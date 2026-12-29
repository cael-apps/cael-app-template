(() => {
  "use strict";

  const boot = window.__CAEL_BOOT__ || {};
  const UI = window.CaelUI;
  const I18n = window.CaelI18n;

  const state = {
    config: { ...(boot.config || {}) },
    themes: Array.isArray(boot.themes) ? boot.themes : [],
    themeWarnings: Array.isArray(boot.theme_warnings) ? boot.theme_warnings : [],
    userFonts: boot.user_fonts || { families: [], faces: [], warnings: [] },
    systemFonts: { all: [], monospace: [] },
    updateResult: null,
  };

  if (I18n && boot.i18n) {
    I18n.init(boot.i18n);
  }

  function tStr(key, fallback, vars) {
    if (!I18n || typeof I18n.t !== "function") return fallback;
    const val = I18n.t(key, vars);
    return typeof val === "string" && val !== key ? val : fallback;
  }

  function postIpc(payload) {
    if (window.ipc && typeof window.ipc.postMessage === "function") {
      window.ipc.postMessage(JSON.stringify(payload));
    }
  }

  function setPref(key, value) {
    state.config[key] = value;
    postIpc({ action: "set_pref", key, value });
  }

  function isFindOpen() {
    const bar = document.getElementById("find-bar");
    return Boolean(bar && !bar.classList.contains("hidden"));
  }

  function toggleFindBar(forceState) {
    const bar = document.getElementById("find-bar");
    if (!bar) return;
    const open = typeof forceState === "boolean" ? forceState : !isFindOpen();
    bar.classList.toggle("hidden", !open);
    if (open) {
      const input = document.getElementById("find-input");
      if (input) {
        input.focus();
        input.select();
      }
    }
    renderToolbar();
  }

  function applySidebar() {
    const el = document.getElementById("sidebar");
    if (!el) return;
    el.classList.toggle("hidden", state.config.sidebar_open === false);
  }

  function applyZoom() {
    const pct = Math.max(50, Math.min(250, Math.round(Number(state.config.zoom_percent) || 100)));
    state.config.zoom_percent = pct;
    document.documentElement.style.setProperty("--zoom-scale", String(pct / 100));
  }

  function stepZoom(delta) {
    const next = Math.max(50, Math.min(250, (Number(state.config.zoom_percent) || 100) + delta));
    setPref("zoom_percent", next);
    applyZoom();
    renderToolbar();
  }

  function resetZoom() {
    setPref("zoom_percent", 100);
    applyZoom();
    renderToolbar();
  }

  function applyFonts() {
    if (!UI) return;
    UI.syncUserFontFaces(state.userFonts.faces || [], { urlPrefix: "" });
    UI.applyFontPreferences({
      uiFont: state.config.ui_font || "default",
      monoFont: state.config.mono_font || "default",
    });
  }

  function openMenu(kind, anchorId, focusFirst) {
    if (!UI) return;
    if (kind === "file") {
      UI.openMenuPopover({
        kind,
        anchorId,
        ariaLabel: tStr("caeltemplate.menu.file_aria", "File menu"),
        focusFirst,
        items: [
          {
            id: "mi-prefs",
            label: `${tStr("common.prefs.title", "Preferences")}…`,
            shortcut: "Ctrl+,",
            onClick: () => openPrefs("appearance"),
          },
          { type: "divider" },
          {
            id: "mi-exit",
            label: tStr("caeltemplate.menu.exit", "Exit"),
            onClick: () => postIpc({ action: "exit" }),
          },
        ],
      });
    } else if (kind === "edit") {
      UI.openMenuPopover({
        kind,
        anchorId,
        ariaLabel: tStr("caeltemplate.menu.edit_aria", "Edit menu"),
        focusFirst,
        items: [
          {
            id: "mi-find",
            label: tStr("caeltemplate.menu.find", "Find…"),
            shortcut: "Ctrl+F",
            onClick: () => toggleFindBar(true),
          },
        ],
      });
    } else if (kind === "view") {
      UI.openMenuPopover({
        kind,
        anchorId,
        ariaLabel: tStr("caeltemplate.menu.view_aria", "View menu"),
        focusFirst,
        items: [
          {
            id: "mi-sidebar",
            label: tStr("caeltemplate.toolbar.sidebar", "Sidebar"),
            role: "menuitemcheckbox",
            checked: state.config.sidebar_open !== false,
            onClick: () => {
              setPref("sidebar_open", state.config.sidebar_open === false);
              applySidebar();
              renderToolbar();
            },
          },
          { type: "divider" },
          {
            id: "mi-theme",
            label: tStr("common.toolbar.theme_cycle_title", "Cycle Theme"),
            shortcut: "Ctrl+Shift+T",
            onClick: () => postIpc({ action: "cycle_theme_mode" }),
          },
          {
            id: "mi-pin",
            label: tStr("common.toolbar.always_on_top_aria", "Always on top"),
            role: "menuitemcheckbox",
            checked: Boolean(state.config.always_on_top),
            shortcut: "Ctrl+Shift+P",
            onClick: () => postIpc({ action: "toggle_always_on_top" }),
          },
          {
            id: "mi-fs",
            label: tStr("caeltemplate.menu.fullscreen", "Toggle Fullscreen"),
            shortcut: "F11",
            onClick: () => postIpc({ action: "toggle_fullscreen" }),
          },
        ],
      });
    }
  }

  function renderToolbar() {
    const bar = document.getElementById("toolbar");
    if (!bar || !UI) return;
    UI.renderStandardToolbar(bar, {
      menus: [
        { id: "file", kind: "file", label: tStr("caeltemplate.menu.file", "File") },
        { id: "edit", kind: "edit", label: tStr("caeltemplate.menu.edit", "Edit") },
        { id: "view", kind: "view", label: tStr("caeltemplate.menu.view", "View") },
      ],
      onOpenMenu: openMenu,
      onCommands: openPalette,
      onAbout: openAbout,
      standardActions: {
        reload: {
          id: "btn-reload",
          title: tStr("caeltemplate.toolbar.reload_title", "Reload (Ctrl+R)"),
          ariaLabel: tStr("caeltemplate.toolbar.reload", "Reload"),
          onClick: (e) => {
            UI.spinIconButton(e.currentTarget);
            postIpc({ action: "reload" });
          },
        },
        sidebar: {
          id: "btn-sidebar",
          active: state.config.sidebar_open !== false,
          ariaPressed: state.config.sidebar_open !== false,
          title: tStr("caeltemplate.toolbar.sidebar_title", "Toggle Sidebar"),
          ariaLabel: tStr("caeltemplate.toolbar.sidebar", "Sidebar"),
          onClick: () => {
            setPref("sidebar_open", state.config.sidebar_open === false);
            applySidebar();
            renderToolbar();
          },
        },
        find: {
          id: "btn-find",
          active: isFindOpen(),
          ariaPressed: isFindOpen(),
          title: tStr("caeltemplate.toolbar.find_title", "Find (Ctrl+F)"),
          ariaLabel: tStr("caeltemplate.toolbar.find", "Find"),
          onClick: () => toggleFindBar(),
        },
      },
      zoom: {
        percent: state.config.zoom_percent || 100,
        onOut: () => stepZoom(-10),
        onReset: resetZoom,
        onIn: () => stepZoom(10),
      },
      theme: {
        mode: state.config.theme_mode || "system",
        onCycle: () => postIpc({ action: "cycle_theme_mode" }),
      },
      pin: {
        active: Boolean(state.config.always_on_top),
        onToggle: () => postIpc({ action: "toggle_always_on_top" }),
      },
    });
  }

  function renderStatusBar(metricsText) {
    const bar = document.getElementById("status-bar");
    if (!bar || !UI) return;
    UI.renderStandardStatusBar(bar, {
      showMetrics: Boolean(state.config.show_ram_metrics),
      metricsText: metricsText || "",
      defaultReady: true,
    });
  }

  function openPrefs(initialTab) {
    if (!UI) return;
    postIpc({ action: "list_fonts" });
    UI.openPrefsModal({
      title: tStr("common.prefs.title", "Preferences"),
      initialTab: initialTab || "appearance",
      categories: [
        UI.buildAppearancePrefsCategory({
          themeMode: state.config.theme_mode || "system",
          colorTheme: state.config.color_theme || "default",
          themes: state.themes,
          themeWarnings: state.themeWarnings,
          accentLight: state.config.accent_light || "default",
          accentDark: state.config.accent_dark || "default",
          boostContrast: Boolean(state.config.boost_contrast),
          backdropBlur: Boolean(state.config.backdrop_blur),
          uiFont: state.config.ui_font || "default",
          monoFont: state.config.mono_font || "default",
          systemFonts: state.systemFonts,
          userFonts: state.userFonts,
          onThemeMode: (mode) => setPref("theme_mode", mode),
          onColorTheme: (id) => setPref("color_theme", id),
          onAccentChange: (light, dark) => {
            setPref("accent_light", light);
            setPref("accent_dark", dark);
          },
          onBoostContrast: (v) => setPref("boost_contrast", v),
          onBackdropBlur: (v) => setPref("backdrop_blur", v),
          onUiFont: (v) => {
            setPref("ui_font", v);
            applyFonts();
          },
          onMonoFont: (v) => {
            setPref("mono_font", v);
            applyFonts();
          },
          onOpenThemesFolder: () => postIpc({ action: "open_themes_dir" }),
          onOpenCustomCss: () => postIpc({ action: "open_custom_css" }),
          onReloadThemes: () => postIpc({ action: "reload_themes" }),
          onExportTheme: () => postIpc({ action: "export_theme" }),
          onOpenFontsFolder: () => postIpc({ action: "open_fonts_folder" }),
          onReloadFonts: () => postIpc({ action: "reload_fonts" }),
        }),
        UI.buildLanguagePrefsCategory({
          onChange: (lang) => postIpc({ action: "set_language", language: lang }),
          onOpenFolder: () => postIpc({ action: "open_locales_folder" }),
          onReload: () => postIpc({ action: "reload_locales" }),
          onExportTemplate: (mode) => postIpc({ action: "export_locale_template", mode }),
        }),
      ],
    });
  }

  function openAbout() {
    if (!UI) return;
    UI.openAboutModal({
      appName: boot.app_name || "CaelTemplate",
      version: boot.version || "0.1.0",
      description: boot.description || "",
      iconSrc: "/icon-128.png",
      repoUrl: boot.repo_url || "https://github.com/cael-apps/caeltemplate",
      licenseUrl: boot.license_url || "https://opensource.org/license/mit",
      onOpenUrl: (url) => postIpc({ action: "open_external", url }),
      onCheckUpdates: () => postIpc({ action: "check_updates" }),
      lastUpdateResult: state.updateResult,
    });
  }

  function openPalette() {
    if (!UI) return;
    UI.openPaletteModal({
      items: [
        {
          mode: "commands",
          badge: "Cmd",
          title: tStr("common.prefs.title", "Preferences"),
          run: () => openPrefs("appearance"),
        },
        {
          mode: "commands",
          badge: "Cmd",
          title: tStr("common.toolbar.theme_cycle_title", "Cycle Theme"),
          run: () => postIpc({ action: "cycle_theme_mode" }),
        },
        {
          mode: "commands",
          badge: "Cmd",
          title: tStr("caeltemplate.toolbar.find", "Find"),
          run: () => toggleFindBar(true),
        },
        {
          mode: "commands",
          badge: "Cmd",
          title: tStr("common.toolbar.about", "About"),
          run: openAbout,
        },
        ...state.themes.map((th) => ({
          mode: "themes",
          badge: "@",
          title: th.name || th.id,
          run: () => setPref("color_theme", th.id),
        })),
      ],
    });
  }

  window.__CAEL_HANDLE_MESSAGE__ = (msg) => {
    if (!msg || typeof msg !== "object") return;
    switch (msg.type) {
      case "config_updated":
        if (msg.config) {
          state.config = { ...msg.config };
          applyZoom();
          applySidebar();
          applyFonts();
          renderToolbar();
          renderStatusBar();
        }
        break;
      case "theme_applied": {
        const root = document.documentElement;
        root.setAttribute("data-theme", msg.effective_theme || "dark");
        root.setAttribute("data-theme-mode", msg.theme_mode || "system");
        root.setAttribute("data-contrast", msg.boost_contrast ? "high" : "standard");
        root.setAttribute("data-backdrop-blur", msg.backdrop_blur ? "on" : "off");
        const styleEl = document.getElementById("cael-theme-css");
        if (styleEl && typeof msg.css === "string") styleEl.textContent = msg.css;
        UI?.clearAccentPreviewCss?.();
        renderToolbar();
        break;
      }
      case "themes_reloaded": {
        state.themes = Array.isArray(msg.themes) ? msg.themes : state.themes;
        state.themeWarnings = Array.isArray(msg.theme_warnings) ? msg.theme_warnings : [];
        const styleEl = document.getElementById("cael-theme-css");
        if (styleEl && typeof msg.css === "string") styleEl.textContent = msg.css;
        break;
      }
      case "user_fonts_updated":
        state.userFonts = msg.user_fonts || state.userFonts;
        applyFonts();
        break;
      case "system_fonts_listed":
        state.systemFonts = msg.fonts || state.systemFonts;
        break;
      case "i18n_updated":
        if (I18n && msg.i18n) {
          I18n.init(msg.i18n);
          renderToolbar();
          renderStatusBar();
        }
        break;
      case "update_result":
        state.updateResult = msg.result || null;
        UI?.setAboutUpdateResult?.(msg.result);
        break;
      case "dialog":
        if (UI && msg.spec) {
          UI.openAppDialog(msg.spec, (choice) => {
            postIpc({ action: "dialog_response", id: msg.spec.id, choice });
          });
        }
        break;
      case "toast":
        if (UI && msg.message) UI.showToast(msg.message);
        break;
      default:
        break;
    }
  };

  document.addEventListener("keydown", (e) => {
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    if (mod && !e.altKey && key === ",") {
      e.preventDefault();
      openPrefs("appearance");
    } else if (mod && !e.altKey && key === "k") {
      e.preventDefault();
      openPalette();
    } else if (mod && !e.altKey && key === "f") {
      e.preventDefault();
      toggleFindBar(true);
    } else if (mod && !e.altKey && key === "r") {
      e.preventDefault();
      postIpc({ action: "reload" });
    } else if (mod && !e.altKey && (e.key === "=" || e.key === "+")) {
      e.preventDefault();
      stepZoom(10);
    } else if (mod && !e.altKey && e.key === "-") {
      e.preventDefault();
      stepZoom(-10);
    } else if (mod && !e.altKey && e.key === "0") {
      e.preventDefault();
      resetZoom();
    } else if (mod && e.shiftKey && key === "t") {
      e.preventDefault();
      postIpc({ action: "cycle_theme_mode" });
    } else if (mod && e.shiftKey && key === "p") {
      e.preventDefault();
      postIpc({ action: "toggle_always_on_top" });
    } else if (e.key === "F11") {
      e.preventDefault();
      postIpc({ action: "toggle_fullscreen" });
    } else if (e.key === "Escape" && isFindOpen()) {
      toggleFindBar(false);
    }
  });

  const findClose = document.getElementById("btn-find-close");
  if (findClose) findClose.addEventListener("click", () => toggleFindBar(false));

  applyZoom();
  applySidebar();
  applyFonts();
  renderToolbar();
  renderStatusBar();
  postIpc({ action: "ready" });
})();
