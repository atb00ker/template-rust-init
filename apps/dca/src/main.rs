//! RustInit for Linux, Windows, and macOS (`apps/dca/README.md`): the web app in a Tauri 2
//! window, with the shared commands and setup from `packages/native`.

// Hides the extra console window on Windows release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use rustinit_native::commands;

fn main() {
    rustinit_native::logging();
    let result = tauri::Builder::default()
        // A second launch shows the running window instead of starting the app twice.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            rustinit_native::show(app);
        }))
        .setup(|app| {
            rustinit_native::show(app.handle());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![commands::app_info])
        .run(tauri::generate_context!());
    if let Err(error) = result {
        tracing::error!(error = %error, "native.app.failed");
        std::process::exit(1);
    }
}
