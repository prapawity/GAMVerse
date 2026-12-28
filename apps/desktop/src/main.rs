#![deny(unsafe_code)]

mod navigation;
mod origin;
mod words;

#[cfg(target_os = "macos")]
mod mac;

fn deny_ipc() -> tauri::http::Response<Vec<u8>> {
    tauri::http::Response::builder()
        .status(403)
        .body(Vec::new())
        .unwrap()
}

#[cfg(target_os = "macos")]
fn main() {
    // The build script validates the signed bundle's actual plist and optional DER
    // before archiving it. No argument can override the office at runtime.
    if std::env::args_os().nth(1).as_deref() == Some(std::ffi::OsStr::new("--check-bundle")) {
        if mac::Configuration::read().is_none() {
            eprintln!("Expected an HTTPS origin and optionally a public CA certificate.");
            std::process::exit(1);
        }
        return;
    }

    tauri::Builder::default()
        .enable_macos_default_menu(false)
        // Tauri otherwise installs a second invoke transport at ipc://localhost.
        .register_uri_scheme_protocol("ipc", |_, _| deny_ipc())
        .invoke_system("")
        .setup(mac::setup)
        .on_window_event(|_, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                mac::quit();
            }
        })
        .run(tauri::generate_context!())
        .expect("GAMVerse desktop runtime failed");
}

#[cfg(test)]
mod tests {
    #[test]
    fn no_ipc_or_remote_capabilities() {
        let config: serde_json::Value =
            serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
        assert_eq!(config["app"]["withGlobalTauri"], false);
        assert_eq!(
            config["app"]["security"]["capabilities"],
            serde_json::json!([])
        );
        // An empty config list would still include discovered capability files.
        assert!(!std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("capabilities")
            .exists());
        let compiled: serde_json::Value =
            serde_json::from_str(include_str!(concat!(env!("OUT_DIR"), "/capabilities.json")))
                .unwrap();
        assert_eq!(compiled, serde_json::json!({}));
        assert_eq!(super::deny_ipc().status(), 403);
    }
}
