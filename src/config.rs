use cael_core::fonts::{sanitize_font_pref, FONT_VALUE_DEFAULT};
use cael_core::i18n::sanitize_config_language;
use cael_core::themes::{sanitize_accent_pref, sanitize_theme_id, ACCENT_VALUE_DEFAULT};
use cael_shell::appearance::ThemeMode;
use cael_shell::config_store::ClampableConfig;
use cael_shell::window::WindowGeometry;
use serde::{Deserialize, Serialize};

pub const MIN_ZOOM_PERCENT: u32 = 50;
pub const MAX_ZOOM_PERCENT: u32 = 250;
pub const DEFAULT_ZOOM_PERCENT: u32 = 100;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
pub struct AppConfig {
    pub theme_mode: ThemeMode,
    pub color_theme: String,
    pub accent_light: String,
    pub accent_dark: String,
    pub language: String,
    pub ui_font: String,
    pub mono_font: String,
    pub boost_contrast: bool,
    pub backdrop_blur: bool,
    pub match_titlebar_color: bool,
    pub mica_backdrop: bool,
    pub gpu_acceleration: bool,
    pub show_ram_metrics: bool,
    pub always_on_top: bool,
    pub sidebar_open: bool,
    pub zoom_percent: u32,
    pub window: WindowGeometry,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            theme_mode: ThemeMode::System,
            color_theme: "default".to_string(),
            accent_light: ACCENT_VALUE_DEFAULT.to_string(),
            accent_dark: ACCENT_VALUE_DEFAULT.to_string(),
            language: "system".to_string(),
            ui_font: FONT_VALUE_DEFAULT.to_string(),
            mono_font: FONT_VALUE_DEFAULT.to_string(),
            boost_contrast: false,
            backdrop_blur: false,
            match_titlebar_color: true,
            mica_backdrop: false,
            gpu_acceleration: false,
            show_ram_metrics: false,
            always_on_top: false,
            sidebar_open: true,
            zoom_percent: DEFAULT_ZOOM_PERCENT,
            window: WindowGeometry::default(),
        }
    }
}

impl ClampableConfig for AppConfig {
    fn clamp(&mut self) {
        self.window.clamp();
        self.color_theme = sanitize_theme_id(&self.color_theme);
        self.accent_light = sanitize_accent_pref(&self.accent_light);
        self.accent_dark = sanitize_accent_pref(&self.accent_dark);
        self.language = sanitize_config_language(&self.language);
        self.ui_font = sanitize_font_pref(&self.ui_font);
        self.mono_font = sanitize_font_pref(&self.mono_font);
        self.zoom_percent = self.zoom_percent.clamp(MIN_ZOOM_PERCENT, MAX_ZOOM_PERCENT);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_config_clamp_bounds_and_hostile_values() {
        let mut cfg = AppConfig {
            color_theme: "  ../../Nord!!  ".to_string(),
            accent_light: "red;background:url(evil)".to_string(),
            accent_dark: "#4F46E5".to_string(),
            language: "../../bad".to_string(),
            ui_font: "Arial;}</style><script>".to_string(),
            mono_font: "Consolas".to_string(),
            zoom_percent: 999,
            ..AppConfig::default()
        };
        cfg.clamp();
        assert_eq!(cfg.color_theme, "nord");
        assert_eq!(sanitize_theme_id("../../../"), "default");
        assert_eq!(cfg.accent_light, ACCENT_VALUE_DEFAULT);
        assert_eq!(cfg.accent_dark, "#4f46e5");
        assert_eq!(cfg.language, "system");
        assert_eq!(cfg.ui_font, FONT_VALUE_DEFAULT);
        assert_eq!(cfg.mono_font, "Consolas");
        assert_eq!(cfg.zoom_percent, MAX_ZOOM_PERCENT);

        cfg.zoom_percent = 0;
        cfg.clamp();
        assert_eq!(cfg.zoom_percent, MIN_ZOOM_PERCENT);
    }
}
