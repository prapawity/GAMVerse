//! The only FFI boundary. WKWebView and all delegates stay on AppKit's main thread.
use super::*;
use crate::navigation::{Action, Decision, ResponseDecision, Target};
use block2::{DynBlock, RcBlock};
use core_foundation::{
    array::{CFArray, CFArrayRef},
    base::{CFType, CFTypeRef, TCFType},
    data::{CFData, CFDataRef},
    string::{CFString, CFStringRef},
};
use objc2::{
    define_class, ffi, msg_send,
    runtime::{AnyObject, MethodImplementation, Sel},
    sel, ClassType,
};
use objc2_foundation::NSURLSessionAuthChallengeDisposition as Disposition;
use objc2_web_kit::*;
use std::ptr::{null, null_mut};
use tauri::webview::PlatformWebview;

// The cached bindings omit Security.framework. Use its public C ABI and keep
// every Create result in a CF owner. No certificates enter the system keychain.
#[repr(C)]
struct SecTrust {
    _opaque: [u8; 0],
}
// SAFETY: NSURLProtectionSpace.serverTrust and +credentialForTrust: use SecTrustRef.
unsafe impl objc2::encode::RefEncode for SecTrust {
    const ENCODING_REF: objc2::encode::Encoding =
        objc2::encode::Encoding::Pointer(&objc2::encode::Encoding::Struct("__SecTrust", &[]));
}

#[link(name = "Security", kind = "framework")]
extern "C" {
    fn SecCertificateCreateWithData(allocator: CFTypeRef, data: CFDataRef) -> CFTypeRef;
    fn SecPolicyCreateSSL(server: u8, hostname: CFStringRef) -> CFTypeRef;
    fn SecTrustSetPolicies(trust: *mut SecTrust, policies: CFTypeRef) -> i32;
    fn SecTrustSetAnchorCertificates(trust: *mut SecTrust, anchors: CFArrayRef) -> i32;
    fn SecTrustSetAnchorCertificatesOnly(trust: *mut SecTrust, only: u8) -> i32;
    fn SecTrustEvaluateWithError(trust: *mut SecTrust, error: *mut CFTypeRef) -> u8;
}

pub(super) struct Certificate(CFType);

impl Certificate {
    pub(super) fn parse(der: &[u8]) -> Option<Self> {
        let data = CFData::from_buffer(der);
        // SAFETY: Security borrows data for this call and returns a nullable +1 certificate.
        unsafe {
            let cert = SecCertificateCreateWithData(null(), data.as_concrete_TypeRef());
            (!cert.is_null()).then(|| Self(CFType::wrap_under_create_rule(cert)))
        }
    }

    fn accepts(&self, origin: &Origin, host: &str, port: isize, trust: *mut SecTrust) -> bool {
        if trust.is_null() || !origin.matches_server(host, port) {
            return false;
        }
        let anchors = CFArray::from_CFTypes(std::slice::from_ref(&self.0));
        let name = CFString::new(&origin.host);
        // SAFETY: the challenge (or test fixture) keeps this SecTrust alive. All
        // policy/anchor objects outlive evaluation, and Security returns a +1 error on failure.
        unsafe {
            let policy = SecPolicyCreateSSL(1, name.as_concrete_TypeRef());
            if policy.is_null() {
                return false;
            }
            let policy = CFType::wrap_under_create_rule(policy);
            SecTrustSetPolicies(trust, policy.as_CFTypeRef()) == 0
                && SecTrustSetAnchorCertificates(trust, anchors.as_concrete_TypeRef()) == 0
                && SecTrustSetAnchorCertificatesOnly(trust, 1) == 0
                && {
                    let mut error = null();
                    let accepted = SecTrustEvaluateWithError(trust, &mut error) != 0;
                    if !error.is_null() {
                        let _failure = CFType::wrap_under_create_rule(error);
                        #[cfg(test)]
                        eprintln!("TLS evaluation: {_failure:?}");
                    }
                    accepted
                }
        }
    }
}

type ChallengeHandler = DynBlock<dyn Fn(Disposition, *mut NSURLCredential)>;

impl Office {
    fn authenticate(&self, challenge: &NSURLAuthenticationChallenge, reply: &ChallengeHandler) {
        let default = || reply.call((Disposition::PerformDefaultHandling, null_mut()));
        let Some(root) = &self.config.anchor else {
            return default();
        };
        let origin = &self.config.origin;
        let space = challenge.protectionSpace();
        let host = space.host().to_string();
        // SAFETY: this Foundation string constant is present on all supported systems.
        if *space.authenticationMethod() != *unsafe { NSURLAuthenticationMethodServerTrust }
            || !origin.matches_server(&host, space.port())
        {
            return default();
        }
        // SAFETY: serverTrust is borrowed from this live server-trust protection space.
        let trust: *mut SecTrust = unsafe { msg_send![&*space, serverTrust] };
        if root.accepts(origin, &host, space.port(), trust) {
            // SAFETY: a validated non-null SecTrust is retained by the resulting credential.
            let credential: Retained<NSURLCredential> =
                unsafe { msg_send![NSURLCredential::class(), credentialForTrust: trust] };
            reply.call((
                Disposition::UseCredential,
                Retained::as_ptr(&credential).cast_mut(),
            ));
        } else {
            reply.call((Disposition::CancelAuthenticationChallenge, null_mut()));
            self.failed();
        }
    }
}

pub(super) fn current_url(web: &WKWebView) -> Option<Url> {
    // SAFETY: main-thread WKWebView getter returns an optional retained URL.
    parse_url(&*unsafe { web.URL() }?)
}

pub(super) fn load(web: &WKWebView, request: &NSURLRequest) {
    // SAFETY: WKWebView copies the validated office request on the main thread.
    unsafe {
        web.loadRequest(request);
    }
}

pub(super) fn capturing(web: &WKWebView) -> bool {
    // SAFETY: both properties are available starting in macOS 12.
    unsafe {
        web.cameraCaptureState() != WKMediaCaptureState::None
            || web.microphoneCaptureState() != WKMediaCaptureState::None
    }
}

pub(super) fn has_draft(web: &WKWebView, script: &str, done: impl Fn(bool) + 'static) {
    let handler = RcBlock::new(move |value: *mut AnyObject, _: *mut NSError| {
        // SAFETY: WebKit lends the nullable result for this callback only.
        let draft = unsafe { value.as_ref() }
            .and_then(|v| v.downcast_ref::<NSNumber>())
            .is_some_and(NSNumber::boolValue);
        done(draft);
    });
    // SAFETY: WebKit copies this owned block and runs it on the main thread.
    // The isolated client world prevents the page from overriding the draft check.
    unsafe {
        web.evaluateJavaScript_inFrame_inContentWorld_completionHandler(
            &NSString::from_str(script),
            None,
            &WKContentWorld::defaultClientWorld(web.mtm()),
            Some(&handler),
        );
    }
}

fn action(input: &WKNavigationAction) -> Option<Action> {
    // SAFETY: WKNavigationAction owns these read-only objects during the callback.
    unsafe {
        let destination = parse_url(&*input.request().URL()?)?;
        let source = input.sourceFrame().filter(|frame| frame.isMainFrame());
        let main_source = source
            .and_then(|frame| frame.request().URL())
            .and_then(|url| parse_url(&url));
        let target = match input.targetFrame() {
            None => Target::Popup,
            Some(frame) if frame.isMainFrame() => Target::Main,
            _ => Target::Embedded,
        };
        Some(Action {
            destination,
            main_source,
            target,
            download: input.shouldPerformDownload(),
            clicked: input.navigationType() == WKNavigationType::LinkActivated,
        })
    }
}

fn failed(office: &Office, error: &NSError) {
    if error.code() != NSURLErrorCancelled || error.domain().to_string() != "NSURLErrorDomain" {
        office.failed();
    }
}

type Policy = WKNavigationActionPolicy;
type Response = WKNavigationResponsePolicy;
type Permission = WKPermissionDecision;

// SAFETY: NSObject has no initialization arguments. All method signatures match
// the platform protocols, including nullable navigations and one-shot blocks.
// The proxy forwards the lifecycle and permitted ordinary navigations to wry.
define_class!(
    #[unsafe(super(NSObject))]
    #[thread_kind = MainThreadOnly]
    #[ivars = Office]
    #[name = "GAMVerseOfficeDelegate"]
    pub(super) struct Delegate;
    unsafe impl NSObjectProtocol for Delegate {}

    unsafe impl WKNavigationDelegate for Delegate {
        #[unsafe(method(webView:didReceiveAuthenticationChallenge:completionHandler:))]
        fn challenge(&self, _: &WKWebView, challenge: &NSURLAuthenticationChallenge, reply: &ChallengeHandler) {
            self.ivars().authenticate(challenge, reply);
        }

        #[unsafe(method(webView:decidePolicyForNavigationAction:decisionHandler:))]
        fn policy(&self, web: &WKWebView, input: &WKNavigationAction, reply: &DynBlock<dyn Fn(Policy)>) {
            let Some(item) = action(input) else { return reply.call((Policy::Cancel,)) };
            match self.ivars().config.origin.decide(&item) {
                Decision::Allow => {
                    // SAFETY: the pinned wry delegate implements this selector; it alone replies.
                    unsafe { self.ivars().wry.webView_decidePolicyForNavigationAction_decisionHandler(web, input, reply); }
                }
                Decision::Browser => {
                    reply.call((Policy::Cancel,));
                    browse(&item.destination);
                }
                Decision::Download => reply.call((Policy::Download,)),
                Decision::Cancel => reply.call((Policy::Cancel,)),
            }
        }

        #[unsafe(method(webView:decidePolicyForNavigationResponse:decisionHandler:))]
        fn response(&self, web: &WKWebView, input: &WKNavigationResponse, reply: &DynBlock<dyn Fn(Response)>) {
            // SAFETY: the response is live for the duration of the policy decision.
            let (main, response, displayable) = unsafe { (input.isForMainFrame(), input.response(), input.canShowMIMEType()) };
            let http = response.downcast_ref::<NSHTTPURLResponse>();
            let disposition = http.and_then(|r| r.valueForHTTPHeaderField(ns_string!("Content-Disposition"))).map(|s| s.to_string());
            let url = response.URL().and_then(|u| parse_url(&u));
            match self.ivars().config.origin.response(main, url.as_ref(), http.map(NSHTTPURLResponse::statusCode),
                displayable, disposition.as_deref()) {
                ResponseDecision::Download => reply.call((Response::Download,)),
                ResponseDecision::Cancel => reply.call((Response::Cancel,)),
                ResponseDecision::Fail => {
                    reply.call((Response::Cancel,));
                    self.ivars().failed();
                }
                ResponseDecision::Allow => {
                    // SAFETY: wry implements this method and receives the original block exactly once.
                    unsafe { self.ivars().wry.webView_decidePolicyForNavigationResponse_decisionHandler(web, input, reply); }
                }
            }
        }

        #[unsafe(method(webView:didCommitNavigation:))]
        fn commit(&self, web: &WKWebView, nav: Option<&WKNavigation>) {
            if let Some(nav) = nav {
                // SAFETY: wry's commit selector requires a non-nil navigation.
                unsafe { self.ivars().wry.webView_didCommitNavigation(web, Some(nav)); }
            }
        }

        #[unsafe(method(webView:didFinishNavigation:))]
        fn finish(&self, web: &WKWebView, nav: Option<&WKNavigation>) {
            if let Some(nav) = nav {
                // SAFETY: wry's finish selector requires a non-nil navigation.
                unsafe { self.ivars().wry.webView_didFinishNavigation(web, Some(nav)); }
            }
            self.ivars().opened();
        }

        #[unsafe(method(webView:didFailProvisionalNavigation:withError:))]
        fn provisional(&self, _: &WKWebView, _: Option<&WKNavigation>, error: &NSError) {
            failed(self.ivars(), error);
        }
        #[unsafe(method(webView:didFailNavigation:withError:))]
        fn failure(&self, _: &WKWebView, _: Option<&WKNavigation>, error: &NSError) {
            failed(self.ivars(), error);
        }
        #[unsafe(method(webViewWebContentProcessDidTerminate:))]
        fn terminated(&self, web: &WKWebView) {
            // SAFETY: wry handles process termination for this same web view.
            unsafe { self.ivars().wry.webViewWebContentProcessDidTerminate(web); }
            self.ivars().loaded.set(false);
            self.ivars().failed();
        }
        #[unsafe(method(webView:navigationResponse:didBecomeDownload:))]
        fn attachment(&self, _: &WKWebView, _: &WKNavigationResponse, download: &WKDownload) {
            // SAFETY: the thread-local owner outlives WebKit's weak download delegate.
            unsafe { download.setDelegate(Some(ProtocolObject::from_ref(self))); }
        }
        #[unsafe(method(webView:navigationAction:didBecomeDownload:))]
        fn download(&self, _: &WKWebView, _: &WKNavigationAction, download: &WKDownload) {
            // SAFETY: the thread-local owner outlives WebKit's weak download delegate.
            unsafe { download.setDelegate(Some(ProtocolObject::from_ref(self))); }
        }
    }

    unsafe impl WKUIDelegate for Delegate {
        #[unsafe(method_id(webView:createWebViewWithConfiguration:forNavigationAction:windowFeatures:))]
        fn popup(&self, web: &WKWebView, _: &WKWebViewConfiguration, input: &WKNavigationAction,
            _: &WKWindowFeatures) -> Option<Retained<WKWebView>> {
            if let Some(mut item) = action(input) {
                item.target = Target::Popup;
                match self.ivars().config.origin.decide(&item) {
                    // SAFETY: WebKit owns the popup request; load only the checked office URL.
                    Decision::Allow => load(web, &*unsafe { input.request() }),
                    Decision::Browser => browse(&item.destination),
                    _ => {}
                }
            }
            None
        }
        #[unsafe(method(webView:requestMediaCapturePermissionForOrigin:initiatedByFrame:type:decisionHandler:))]
        fn media(&self, _: &WKWebView, origin: &WKSecurityOrigin, frame: &WKFrameInfo,
            _: WKMediaCaptureType, reply: &DynBlock<dyn Fn(Permission)>) {
            // SAFETY: WebKit supplies the initiating frame and security origin on the main thread.
            let prompt = unsafe { self.ivars().config.origin.may_prompt(frame.isMainFrame(),
                &origin.protocol().to_string(), &origin.host().to_string(), origin.port()) };
            reply.call((if prompt { Permission::Prompt } else { Permission::Deny },));
        }
        #[unsafe(method(webView:runOpenPanelWithParameters:initiatedByFrame:completionHandler:))]
        fn file(&self, web: &WKWebView, params: &WKOpenPanelParameters, frame: &WKFrameInfo,
            reply: &DynBlock<dyn Fn(*mut NSArray<NSURL>)>) {
            // SAFETY: WebKit lends both objects for this callback.
            let (main, multiple) = unsafe { (frame.isMainFrame(), params.allowsMultipleSelection()) };
            let Some(window) = web.window().filter(|_| main) else { return reply.call((null_mut(),)) };
            let panel = NSOpenPanel::openPanel(self.mtm());
            panel.setAllowsMultipleSelection(multiple);
            let picker = panel.clone();
            let reply = reply.copy();
            panel.beginSheetModalForWindow_completionHandler(&window, &RcBlock::new(move |result| {
                if result == NSModalResponseOK {
                    let urls = picker.URLs();
                    reply.call((Retained::as_ptr(&urls).cast_mut(),));
                } else { reply.call((null_mut(),)); }
            }));
        }
    }

    unsafe impl WKDownloadDelegate for Delegate {
        #[unsafe(method(download:decideDestinationUsingResponse:suggestedFilename:completionHandler:))]
        fn destination(&self, download: &WKDownload, _: &NSURLResponse, name: &NSString, reply: &DynBlock<dyn Fn(*mut NSURL)>) {
            let url = self.ivars().downloads.begin(download as *const _ as usize, name);
            reply.call((url.as_ref().map_or(null_mut(), |u| Retained::as_ptr(u).cast_mut()),));
        }
        #[unsafe(method(download:didReceiveAuthenticationChallenge:completionHandler:))]
        fn download_challenge(&self, _: &WKDownload, challenge: &NSURLAuthenticationChallenge, reply: &ChallengeHandler) {
            self.ivars().authenticate(challenge, reply);
        }
        #[unsafe(method(download:willPerformHTTPRedirection:newRequest:decisionHandler:))]
        fn redirect(&self, _: &WKDownload, _: &NSHTTPURLResponse, request: &NSURLRequest,
            reply: &DynBlock<dyn Fn(WKDownloadRedirectPolicy)>) {
            let allowed = request.URL().and_then(|url| parse_url(&url)).is_some_and(|url| self.ivars().config.origin.contains(&url));
            reply.call((if allowed { WKDownloadRedirectPolicy::Allow } else { WKDownloadRedirectPolicy::Cancel },));
        }
        #[unsafe(method(downloadDidFinish:))]
        fn saved(&self, download: &WKDownload) {
            self.ivars().downloads.finish(download as *const _ as usize, self.mtm(), self.ivars().words.get());
        }
        #[unsafe(method(download:didFailWithError:resumeData:))]
        fn save_failed(&self, download: &WKDownload, error: &NSError, _: Option<&NSData>) {
            self.ivars().downloads.fail(download as *const _ as usize, error.code() == NSURLErrorCancelled,
                self.mtm(), self.ivars().words.get());
        }
    }

    impl Delegate {
        #[unsafe(method(retry:))]
        fn retry(&self, _: &AnyObject) { self.ivars().connect(); }
        #[unsafe(method(openBrowser:))]
        fn browser(&self, _: &AnyObject) { browse(&self.ivars().config.origin.home); }
        #[unsafe(method(switchLanguage:))]
        fn language(&self, _: &AnyObject) {
            let words = Words { thai: !self.ivars().words.get().thai };
            self.ivars().words.set(words);
            NSUserDefaults::standardUserDefaults().setBool_forKey(words.thai, ns_string!("macThai"));
            self.menu(words);
            self.ivars().failed();
        }
        #[unsafe(method(reloadOffice:))]
        fn reload(&self, _: &AnyObject) {
            if self.ivars().status.hidden() { self.ivars().check_leave(false); }
            else { self.ivars().connect(); }
        }
    }
);

impl Delegate {
    pub(super) fn bind_menu(&self, item: &NSMenuItem, command: menu::Command) {
        let action = command.selector();
        // SAFETY: Command is restricted to single-sender selectors in menu.rs.
        // AppKit resolves standard commands via the responder chain.
        unsafe {
            if action == sel!(openBrowser:) || action == sel!(reloadOffice:) {
                item.setTarget(Some(self));
            }
            item.setAction(Some(action));
        }
    }
}

type Termination = NSApplicationTerminateReply;

extern "C-unwind" fn should_quit(_: *mut AnyObject, _: Sel, _: *mut NSApplication) -> Termination {
    DELEGATE.with(|slot| {
        let Some(delegate) = slot.get() else {
            return Termination::TerminateNow;
        };
        let office = delegate.ivars();
        if office.checking.get() {
            return Termination::TerminateCancel;
        }
        if !office.status.hidden() {
            return Termination::TerminateNow;
        }
        office.check_leave(true);
        Termination::TerminateLater
    })
}

fn guard_quit(app: &NSApplication) {
    let delegate = app.delegate().expect("Tao app delegate");
    let object: &AnyObject = (*delegate).as_ref();
    let selector = sel!(applicationShouldTerminate:);
    let implementation =
        should_quit as extern "C-unwind" fn(*mut AnyObject, Sel, *mut NSApplication) -> Termination;
    // SAFETY: the pinned Tao delegate lacks this optional method. Add only (never
    // replace), with the 64-bit NSUInteger(id, SEL, NSApplication*) ABI. Refresh
    // AppKit's cached selectors without taking over Tao's lifecycle callbacks.
    let added = unsafe {
        ffi::class_addMethod(
            std::ptr::from_ref(object.class()).cast_mut(),
            selector,
            implementation.__imp(),
            c"Q@:@".as_ptr(),
        )
    };
    assert!(
        added.as_bool(),
        "unexpected applicationShouldTerminate: implementation"
    );
    app.setDelegate(None);
    app.setDelegate(Some(&delegate));
}

pub(super) fn install(
    platform: PlatformWebview,
    config: Configuration,
    words: Words,
    mtm: MainThreadMarker,
) {
    // SAFETY: Tauri's with_webview supplies a live WKWebView on macOS. Retain
    // it and its original weak navigation delegate before leaving the callback.
    let (web, wry) = unsafe {
        let web = Retained::retain(platform.inner().cast::<WKWebView>()).unwrap();
        let wry = web.navigationDelegate().expect("wry navigation delegate");
        let settings = web.configuration();
        let controller = settings.userContentController();
        controller.removeAllUserScripts();
        controller.removeAllScriptMessageHandlers();
        assert_eq!(controller.userScripts().count(), 0);
        assert!(
            web.URL().is_none() && !web.isLoading(),
            "unexpected navigation before WebKit policy"
        );
        let store = settings.websiteDataStore();
        assert!(store.isPersistent());
        assert!(settings.preferences().isElementFullscreenEnabled());
        assert_eq!(
            settings.mediaTypesRequiringUserActionForPlayback(),
            WKAudiovisualMediaTypes::None
        );
        web.setUnderPageBackgroundColor(Some(&connection::background()));
        (web, wry)
    };
    web.setHidden(false);
    let window = web.window().expect("office webview window");
    let status = Connection::new(&window);
    let this = Delegate::alloc(mtm).set_ivars(Office {
        config,
        web: web.clone(),
        wry,
        status,
        downloads: Downloads::default(),
        words: Cell::new(words),
        loaded: Cell::new(false),
        checking: Cell::new(false),
    });
    // SAFETY: the NSObject subclass has initialized Rust ivars and uses NSObject.init.
    let delegate: Retained<Delegate> = unsafe { msg_send![super(this), init] };
    DELEGATE.with(|slot| assert!(slot.set(delegate.clone()).is_ok()));
    let app = NSApplication::sharedApplication(mtm);
    guard_quit(&app);
    delegate.menu(words);
    let office = delegate.ivars();
    // SAFETY: the thread-local retains all weak targets. Assign the complete
    // proxy afresh so WebKit caches the challenge selector before loadRequest.
    unsafe {
        web.setNavigationDelegate(None);
        web.setNavigationDelegate(Some(ProtocolObject::from_ref(&*delegate)));
        web.setUIDelegate(Some(ProtocolObject::from_ref(&*delegate)));
        for (button, selector) in [
            (&office.status.retry, sel!(retry:)),
            (&office.status.browser, sel!(openBrowser:)),
            (&office.status.language, sel!(switchLanguage:)),
        ] {
            button.setTarget(Some(&delegate));
            button.setAction(Some(selector));
        }
    }
    office.connect();
    window.makeKeyAndOrderFront(None);
}

#[cfg(test)]
#[test]
#[ignore = "requires public DER fixtures and macOS trust services"]
fn local_trust_chain() {
    // Same optional DER fixtures as apps/macos/Tests/OfficeOriginTests.swift.
    let dir =
        std::env::var("GAMVERSE_MAC_TEST_CERTS").expect("directory with ca.cer, 1.cer and 2.cer");
    let address = std::env::var("GAMVERSE_MAC_TEST_ORIGIN").expect("fixture HTTPS origin");
    extern "C" {
        fn SecPolicyCreateBasicX509() -> CFTypeRef;
        fn SecTrustCreateWithCertificates(
            chain: CFArrayRef,
            policy: CFTypeRef,
            result: *mut CFTypeRef,
        ) -> i32;
        fn SecTrustSetNetworkFetchAllowed(trust: *mut SecTrust, allowed: u8) -> i32;
    }
    let cert = |name| {
        Certificate::parse(&std::fs::read(std::path::Path::new(&dir).join(name)).unwrap()).unwrap()
    };
    let origin = Origin::parse(&address).unwrap();
    let root = cert("ca.cer");
    let chain = CFArray::from_CFTypes(&[cert("1.cer").0, cert("2.cer").0]);
    // SAFETY: all inputs are live CF objects. Each successful Create gives us
    // a +1 object, released only after this offline trust evaluation.
    let owner = unsafe {
        let policy = SecPolicyCreateBasicX509();
        assert!(!policy.is_null());
        let policy = CFType::wrap_under_create_rule(policy);
        let mut value = null();
        assert_eq!(
            SecTrustCreateWithCertificates(
                chain.as_concrete_TypeRef(),
                policy.as_CFTypeRef(),
                &mut value
            ),
            0
        );
        assert!(!value.is_null());
        assert_eq!(
            SecTrustSetNetworkFetchAllowed(value.cast_mut().cast(), 0),
            0
        );
        CFType::wrap_under_create_rule(value)
    };
    let trust = owner.as_CFTypeRef().cast_mut().cast();
    let port = origin.port as isize;
    assert!(!root.accepts(&origin, "another.invalid", port, trust));
    assert!(!root.accepts(&origin, &origin.host, port + 1, trust));
    assert!(root.accepts(&origin, &origin.host, port, trust));
    let other = Origin::parse("https://other.invalid").unwrap();
    assert!(!root.accepts(&other, &other.host, 443, trust));
}

#[cfg(test)]
#[test]
fn foundation_server_trust_abi() {
    NSURLProtectionSpace::class()
        .verify_sel::<(), *mut SecTrust>(sel!(serverTrust))
        .unwrap();
    NSURLCredential::class()
        .metaclass()
        .verify_sel::<(*mut SecTrust,), *mut NSURLCredential>(sel!(credentialForTrust:))
        .unwrap();
}
