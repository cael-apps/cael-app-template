pub mod config;
pub mod html;
pub mod i18n;
pub mod ipc;

use cael_core::AppMeta;

pub const APP_VERSION: &str = env!("CARGO_PKG_VERSION");

pub const META: AppMeta = AppMeta {
    display_name: "CaelTemplate",
    slug: "caeltemplate",
    winget_id: "Cael.CaelTemplate",
    repo_owner: "cael-apps",
    repo_slug: "caeltemplate",
    description: "Starter template repository for fast, offline-first CaelApps desktop applications built on cael-kit.",
    prog_id: "CaelTemplate.Document",
    file_type_name: "File",
    file_extensions: &[],
    mime_types: &[],
    desktop_categories: "Utility;",
};
