mod connection;
mod downloads;
mod menu;
#[allow(unsafe_code)]
mod native;

use crate::{origin::Origin, words::Words};
use connection::Connection;
use downloads::Downloads;
use native::{Certificate, Delegate};
use objc2::{
    rc::Retained, runtime::ProtocolObject, DefinedClass, MainThreadMarker, MainThreadOnly,
};
use objc2_app_kit::*;
use objc2_foundation::*;
use objc2_web_kit::{WKNavigationDelegate, WKWebView};
use std::cell::{Cell, OnceCell};
use tauri::{WebviewUrl, WebviewWindowBuilder};
use url::Url;

const TIMEOUT_SECONDS: f64 = 15.;
const DRAFT_CHECK: &str = "Array.from(document.querySelectorAll('textarea')).some(field => field.value.trim().length > 0)";

pub struct Configuration {
    origin: Origin,
    anchor: Option<Certificate>,
}

impl Configuration {
    pub fn read() -> Option<Self> {
        let bundle = NSBundle::mainBundle();
        let address = bundle
            .objectForInfoDictionaryKey(ns_string!("GAMVerseServer"))?
            .downcast::<NSString>()
            .ok()?;
        let ca = bundle
            .URLForResource_withExtension(Some(ns_string!("ServerRoot")), Some(ns_string!("cer")));
        let expected = bundle
            .objectForInfoDictionaryKey(ns_string!("GAMVerseHasCA"))?
            .downcast::<NSNumber>()
            .ok()?
            .boolValue();
        if expected != ca.is_some() {
            return None;
        }
        let der = match ca {
            Some(url) => Some(NSData::dataWithContentsOfURL(&url)?.to_vec()),
            None => None,
        };
        Self::new(&address.to_string(), der.as_deref())
    }

    fn new(address: &str, der: Option<&[u8]>) -> Option<Self> {
        let origin = Origin::parse(address)?;
        let anchor = match der {
            Some(bytes) => Some(Certificate::parse(bytes)?),
            None => None,
        };
        Some(Self { origin, anchor })
    }
}

// WebKit and AppKit use weak delegates and targets. The single app window owns
// this on its main thread until termination, including during async callbacks.
thread_local! {
    static DELEGATE: OnceCell<Retained<Delegate>> = const { OnceCell::new() };
}

struct Office {
    config: Configuration,
    web: Retained<WKWebView>,
    wry: Retained<ProtocolObject<dyn WKNavigationDelegate>>,
    status: Connection,
    downloads: Downloads,
    words: Cell<Words>,
    loaded: Cell<bool>,
    checking: Cell<bool>,
}

pub fn setup(app: &mut tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    let mtm = MainThreadMarker::new().expect("Tauri setup must be on the main thread");
    let size = connection::window_size(mtm);
    // tauri-runtime-wry explicitly skips with_url for about:blank. WebKit
    // must have no navigation in flight until native::install completes.
    let window = WebviewWindowBuilder::new(
        app,
        "office",
        WebviewUrl::CustomProtocol(Url::parse("about:blank")?),
    )
    .title("GAMVerse")
    .inner_size(size.width, size.height)
    .min_inner_size(460., 480.)
    .center()
    .visible(false)
    .disable_drag_drop_handler()
    .build()?;
    window.with_webview(|platform| {
        let mtm = MainThreadMarker::new().expect("WKWebView is main-thread only");
        let words = connection::language();
        let Some(config) = Configuration::read() else {
            let alert = NSAlert::new(mtm);
            alert.setMessageText(&NSString::from_str(
                words.pick("Invalid office configuration", "การตั้งค่าออฟฟิศไม่ถูกต้อง"),
            ));
            alert.runModal();
            quit();
            return;
        };
        native::install(platform, config, words, mtm);
    })?;
    Ok(())
}

pub fn quit() {
    let mtm = MainThreadMarker::new().expect("macOS window events run on the main thread");
    NSApplication::sharedApplication(mtm).terminate(None);
}

fn parse_url(url: &NSURL) -> Option<Url> {
    // URL parsing alone can normalize away empty userinfo.
    if url.user().is_some() || url.password().is_some() {
        return None;
    }
    Url::parse(&url.absoluteString()?.to_string()).ok()
}

fn ns_url(url: &Url) -> Retained<NSURL> {
    NSURL::URLWithString(&NSString::from_str(url.as_str())).expect("validated URL")
}

fn browse(url: &Url) {
    NSWorkspace::sharedWorkspace().openURL(&ns_url(url));
}

impl Office {
    fn connect(&self) {
        self.status.show(self.words.get(), false);
        self.loaded.set(false);
        let origin = &self.config.origin;
        let start = native::current_url(&self.web)
            .filter(|url| origin.contains(url))
            .unwrap_or_else(|| origin.home.clone());
        let request = NSURLRequest::requestWithURL_cachePolicy_timeoutInterval(
            &ns_url(&start),
            NSURLRequestCachePolicy::ReloadIgnoringLocalCacheData,
            TIMEOUT_SECONDS,
        );
        native::load(&self.web, &request);
    }

    fn opened(&self) {
        self.loaded.set(true);
        self.status.hide();
        if let Some(window) = self.web.window() {
            window.makeFirstResponder(Some(&self.web));
        }
    }

    fn failed(&self) {
        if !self.loaded.get() {
            self.status.show(self.words.get(), true);
        }
    }

    fn check_leave(&self, quitting: bool) {
        if self.checking.replace(true) {
            return;
        }
        let capture = native::capturing(&self.web);
        let in_office =
            native::current_url(&self.web).is_some_and(|url| url.path().starts_with("/office/"));
        native::has_draft(&self.web, DRAFT_CHECK, move |draft| {
            DELEGATE.with(|slot| {
                let office = slot.get().unwrap().ivars();
                let words = office.words.get();
                let mtm = office.web.mtm();
                let allowed = words
                    .warning(in_office, capture, draft)
                    .is_none_or(|text| connection::confirm(mtm, words, &text));
                office.checking.set(false);
                if quitting {
                    NSApplication::sharedApplication(mtm)
                        .replyToApplicationShouldTerminate(allowed);
                } else if allowed {
                    office.connect();
                }
            });
        });
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn optional_ca_must_parse() {
        assert!(Configuration::new("https://localhost", None)
            .unwrap()
            .anchor
            .is_none());
        assert!(Configuration::new("https://localhost", Some(&[1, 2])).is_none());
    }
}

#[cfg(test)]
#[test]
fn webkit_sees_the_native_selectors() {
    use objc2::{sel, ClassType};
    for selector in [
        sel!(webView:didReceiveAuthenticationChallenge:completionHandler:),
        sel!(webView:decidePolicyForNavigationAction:decisionHandler:),
        sel!(webView:decidePolicyForNavigationResponse:decisionHandler:),
        sel!(webView:didCommitNavigation:),
        sel!(webView:didFinishNavigation:),
        sel!(webView:createWebViewWithConfiguration:forNavigationAction:windowFeatures:),
        sel!(webView:requestMediaCapturePermissionForOrigin:initiatedByFrame:type:decisionHandler:),
        sel!(webView:runOpenPanelWithParameters:initiatedByFrame:completionHandler:),
        sel!(webView:navigationAction:didBecomeDownload:),
        sel!(webView:navigationResponse:didBecomeDownload:),
        sel!(download:decideDestinationUsingResponse:suggestedFilename:completionHandler:),
        sel!(download:didReceiveAuthenticationChallenge:completionHandler:),
        sel!(downloadDidFinish:),
        sel!(retry:),
        sel!(reloadOffice:),
        sel!(switchLanguage:),
        sel!(openBrowser:),
    ] {
        assert!(Delegate::class().responds_to(selector), "{selector:?}");
    }
}
