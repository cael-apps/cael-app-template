(() => {
  "use strict";

  const boot = window.__CAEL_BOOT__ || {};
  const UI = window.CaelUI;
  const I18n = window.CaelI18n;

  const state = {
    config: { ...(boot.config || {}) },
    effectiveTheme: boot.effective_theme || "dark",
    i18nPayload: boot.i18n || {},
    themes: Array.isArray(boot.themes) ? boot.themes : [],
    themeWarnings: Array.isArray(boot.theme_warnings) ? boot.theme_warnings : [],
    userFonts: boot.user_fonts || { families: [], faces: [], warnings: [] },
    systemFonts: null,
    loadingSystemFonts: false,
    activeAccentPrefsApi: null,
    activeThemeActionsApi: null,
    activeFontPrefsApi: null,
    updateResult: null,
    lastThemeMode: boot.config?.theme_mode || "system",
    ramTimer: null,
    lastRamText: "",
  };

  if (I18n && boot.i18n) {
    I18n.init(boot.i18n);
  }

  function tStr(key, fallback, vars) {
    if (!I18n || typeof I18n.t !== "function") return fallback;
    const val = I18n.t(key, vars);
    return typeof val === "string" && val !== key ? val : fallback;
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function themeModeLabel(mode) {
    if (mode === "light") return tStr("common.toolbar.theme_light", "Light");
    if (mode === "dark") return tStr("common.toolbar.theme_dark", "Dark");
    return tStr("common.toolbar.theme_system", "System");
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
    const elNode = document.getElementById("sidebar");
    if (!elNode) return;
    elNode.classList.toggle("hidden", state.config.sidebar_open === false);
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
      metricsText: metricsText !== undefined ? metricsText : state.lastRamText || "",
      defaultReady: true,
    });
  }

  function formatRamMetrics(metrics) {
    if (!metrics || typeof metrics !== "object") return "";
    const total = Number(metrics.total_bytes) || 0;
    const app = Number(metrics.app_bytes) || 0;
    const wv = Number(metrics.webview_bytes) || 0;
    const toMb = (b) => `${(b / (1024 * 1024)).toFixed(1)} MB`;
    if (total > 0) {
      return `RAM ${toMb(total)} (${toMb(app)} + ${toMb(wv)})`;
    }
    return "";
  }

  function syncRamTimer() {
    const want = Boolean(state.config.show_ram_metrics) && !document.hidden;
    if (want && state.ramTimer === null) {
      postIpc({ action: "request_ram_metrics" });
      state.ramTimer = window.setInterval(() => {
        if (!document.hidden && state.config.show_ram_metrics) {
          postIpc({ action: "request_ram_metrics" });
        }
      }, 3000);
    } else if (!want && state.ramTimer !== null) {
      window.clearInterval(state.ramTimer);
      state.ramTimer = null;
    }
  }

  function openPrefs(activeTab, preserveFocus) {
    if (!UI) return;
    const i18nPayload = state.i18nPayload || {};
    const categories = [
      {
        id: "appearance",
        label: tStr("caeltemplate.prefs.appearance", "Appearance"),
        render: (panel) => {
          panel.textContent = "";
          panel.appendChild(
            el(
              "h3",
              "prefs-section-title",
              tStr("caeltemplate.prefs.theme_contrast", "Theme & Contrast"),
            ),
          );

          const modeRow = el("div", "prefs-row");
          modeRow.appendChild(
            el("div", "prefs-row-label", tStr("caeltemplate.prefs.theme_mode", "Theme Mode")),
          );
          const seg = el("div", "seg-group three");
          ["system", "light", "dark"].forEach((mode) => {
            const btn = el("button", "seg-btn", themeModeLabel(mode));
            btn.type = "button";
            if ((state.config.theme_mode || "system") === mode) {
              btn.classList.add("active", "cael-active");
            }
            btn.addEventListener("click", () => {
              setPref("theme_mode", mode);
              seg.querySelectorAll(".seg-btn").forEach((b) => {
                b.classList.toggle("active", b === btn);
                b.classList.toggle("cael-active", b === btn);
              });
            });
            seg.appendChild(btn);
          });
          modeRow.appendChild(seg);
          panel.appendChild(modeRow);

          const themeRow = el("div", "prefs-row");
          const themeLabel = el(
            "label",
            "prefs-row-label",
            tStr("common.prefs.theme.color_label", "Color Theme"),
          );
          themeLabel.htmlFor = "pref-color-theme";
          themeRow.appendChild(themeLabel);
          const themeSel = document.createElement("select");
          themeSel.className = "pop-select";
          themeSel.id = "pref-color-theme";
          UI.orderThemes(state.themes).forEach((t) => {
            const opt = document.createElement("option");
            opt.value = t.id;
            const label = UI.themeDisplayName(t);
            opt.textContent = t.is_user
              ? tStr("caeltemplate.prefs.theme_custom_suffix", "{name} (Custom)", { name: label })
              : label;
            themeSel.appendChild(opt);
          });
          themeSel.value = state.config.color_theme || "default";
          themeSel.addEventListener("change", () => {
            setPref("color_theme", themeSel.value);
          });
          themeRow.appendChild(themeSel);
          panel.appendChild(themeRow);

          state.activeAccentPrefsApi = UI.buildAccentPrefsSection({
            accentLight: state.config.accent_light || "default",
            accentDark: state.config.accent_dark || "default",
            effectiveTheme: state.effectiveTheme,
            onChange: (mode, value) => {
              setPref(mode === "dark" ? "accent_dark" : "accent_light", value);
            },
          });
          panel.appendChild(state.activeAccentPrefsApi.element);

          const makeCheck = (id, key, label, desc) => {
            const row = el("div", "prefs-row");
            const lbl = el("label", "pop-check");
            const cb = document.createElement("input");
            cb.id = id;
            cb.type = "checkbox";
            cb.checked = Boolean(state.config[key]);
            cb.addEventListener("change", () => {
              setPref(key, cb.checked);
            });
            lbl.appendChild(cb);
            lbl.appendChild(el("span", "", label));
            row.appendChild(lbl);
            if (desc) row.appendChild(el("div", "prefs-desc", desc));
            return row;
          };

          panel.appendChild(
            makeCheck(
              "pref-boost-contrast",
              "boost_contrast",
              tStr("caeltemplate.prefs.boost_contrast", "Boost UI Contrast"),
              tStr(
                "caeltemplate.prefs.boost_contrast_desc",
                "Stronger borders and WCAG 2.1 AA accent highlights.",
              ),
            ),
          );
          panel.appendChild(
            makeCheck(
              "pref-backdrop-blur",
              "backdrop_blur",
              tStr("caeltemplate.prefs.backdrop_blur", "Modal Backdrop Blur"),
              tStr(
                "caeltemplate.prefs.backdrop_blur_desc",
                "Blur background behind dialogs (uses extra GPU/CPU).",
              ),
            ),
          );
          if (boot.is_windows) {
            panel.appendChild(
              makeCheck(
                "pref-match-titlebar",
                "match_titlebar_color",
                tStr("caeltemplate.prefs.match_titlebar", "Match Titlebar Color"),
                tStr(
                  "caeltemplate.prefs.match_titlebar_desc",
                  "Tint the Windows caption bar to match the active theme.",
                ),
              ),
            );
            panel.appendChild(
              makeCheck(
                "pref-mica",
                "mica_backdrop",
                tStr("caeltemplate.prefs.mica_backdrop", "Mica Window Backdrop"),
                tStr(
                  "caeltemplate.prefs.mica_backdrop_desc",
                  "Enable Windows 11 translucent Mica backdrop.",
                ),
              ),
            );
          }

          state.activeThemeActionsApi = UI.buildThemeActionsSection({
            deferReloadStatus: true,
            warnings: state.themeWarnings,
            showCustomCss: true,
            customCssLabel: tStr("caeltemplate.prefs.open_custom_css", "Open custom.css"),
            onOpenFolder: () => postIpc({ action: "open_themes_dir" }),
            onOpenCustomCss: () => postIpc({ action: "open_custom_css" }),
            onExportCurrent: () => postIpc({ action: "export_theme" }),
            onReload: () => postIpc({ action: "reload_themes" }),
          });
          panel.appendChild(state.activeThemeActionsApi.element);

          if (!state.systemFonts && !state.loadingSystemFonts) {
            state.loadingSystemFonts = true;
            postIpc({ action: "list_fonts" });
          }
          state.activeFontPrefsApi = UI.buildFontPrefsSection({
            uiFont: state.config.ui_font || "default",
            monoFont: state.config.mono_font || "default",
            systemFonts: state.systemFonts,
            userFonts: state.userFonts,
            loadingSystemFonts: state.loadingSystemFonts,
            onUiFontChange: (v) => {
              setPref("ui_font", v);
              applyFonts();
            },
            onMonoFontChange: (v) => {
              setPref("mono_font", v);
              applyFonts();
            },
            onOpenFontsFolder: () => postIpc({ action: "open_fonts_folder" }),
            onReloadFonts: () => postIpc({ action: "reload_fonts" }),
          });
          panel.appendChild(state.activeFontPrefsApi.element);
        },
      },
      UI.buildLanguagePrefsCategory({
        configLanguage: i18nPayload.config_language,
        activeLocale: i18nPayload.active_locale,
        systemLocale: i18nPayload.system_locale,
        availableLocales: i18nPayload.available_locales,
        localesDirDisplay: i18nPayload.locales_dir_display,
        sharedLocalesDirDisplay: i18nPayload.shared_locales_dir_display,
        loadWarnings: i18nPayload.load_warnings,
        onChange: (language) => postIpc({ action: "set_language", language }),
        onReload: () => postIpc({ action: "reload_locales" }),
        onOpenFolder: () => postIpc({ action: "open_locales_folder" }),
        onExportTemplate: () => postIpc({ action: "export_locale_template", mode: "english" }),
        onExportCurrent: () => postIpc({ action: "export_locale_template", mode: "current" }),
      }),
    ];

    UI.openPrefsModal({
      title: tStr("common.prefs.title", "Preferences"),
      activeTab: typeof activeTab === "string" ? activeTab : "appearance",
      preserveFocus: Boolean(preserveFocus),
      categories,
      onClose: () => {
        state.activeAccentPrefsApi = null;
        state.activeThemeActionsApi = null;
        state.activeFontPrefsApi = null;
      },
    });
  }

  function openAbout() {
    if (!UI) return;
    UI.openAboutModal({
      name: boot.app_name || "CaelTemplate",
      version: boot.version || "0.1.0",
      description: boot.description || "",
      iconUrl: "/icon-128.png",
      repoUrl: boot.repo_url || "https://github.com/cael-apps/caeltemplate",
      licenseUrl: boot.license_url || "https://opensource.org/license/mit",
      onOpenUrl: (url) => postIpc({ action: "open_external", url }),
      onCheckUpdates: () => postIpc({ action: "check_updates" }),
      lastUpdateResult: state.updateResult,
    });
  }

  function openPalette() {
    if (!UI) return;
    UI.openCommandPalette({
      hints: [
        { prefix: ">", label: tStr("common.palette.hint_commands", "commands") },
        { prefix: "@", label: tStr("common.palette.hint_themes", "themes") },
      ],
      getItems: () => [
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
          title: UI.themeDisplayName(th),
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
          syncRamTimer();
        }
        break;
      case "ram_metrics":
        state.lastRamText = formatRamMetrics(msg.metrics);
        renderStatusBar(state.lastRamText);
        break;
      case "theme_applied": {
        state.effectiveTheme = msg.effective_theme || state.effectiveTheme;
        if (typeof msg.theme_mode === "string") state.config.theme_mode = msg.theme_mode;
        if (typeof msg.color_theme === "string") state.config.color_theme = msg.color_theme;
        if (typeof msg.boost_contrast === "boolean") {
          state.config.boost_contrast = msg.boost_contrast;
        }
        if (typeof msg.backdrop_blur === "boolean") {
          state.config.backdrop_blur = msg.backdrop_blur;
        }
        const root = document.documentElement;
        root.setAttribute("data-theme", msg.effective_theme || "dark");
        root.setAttribute("data-theme-mode", msg.theme_mode || "system");
        root.setAttribute("data-contrast", msg.boost_contrast ? "high" : "standard");
        root.setAttribute("data-backdrop-blur", msg.backdrop_blur ? "on" : "off");
        const styleEl = document.getElementById("cael-theme-css");
        if (styleEl && typeof msg.css === "string") styleEl.textContent = msg.css;
        UI?.clearAccentPreviewCss?.();
        state.activeAccentPrefsApi?.sync?.({
          accentLight: state.config.accent_light || "default",
          accentDark: state.config.accent_dark || "default",
          effectiveTheme: state.effectiveTheme,
        });
        renderToolbar();
        if (typeof msg.theme_mode === "string" && state.lastThemeMode !== msg.theme_mode) {
          state.lastThemeMode = msg.theme_mode;
          UI?.announce?.(themeModeLabel(msg.theme_mode));
        }
        break;
      }
      case "themes_reloaded": {
        state.themes = Array.isArray(msg.themes) ? msg.themes : state.themes;
        state.themeWarnings = Array.isArray(msg.theme_warnings) ? msg.theme_warnings : [];
        const styleEl = document.getElementById("cael-theme-css");
        if (styleEl && typeof msg.css === "string") styleEl.textContent = msg.css;
        const themeSel = document.getElementById("pref-color-theme");
        if (themeSel && UI) {
          themeSel.textContent = "";
          UI.orderThemes(state.themes).forEach((t) => {
            const opt = document.createElement("option");
            opt.value = t.id;
            const label = UI.themeDisplayName(t);
            opt.textContent = t.is_user
              ? tStr("caeltemplate.prefs.theme_custom_suffix", "{name} (Custom)", { name: label })
              : label;
            themeSel.appendChild(opt);
          });
          themeSel.value = state.config.color_theme || "default";
        }
        state.activeThemeActionsApi?.updateWarnings?.(
          state.themeWarnings,
          tStr("common.prefs.theme.reloaded", "Themes reloaded."),
        );
        break;
      }
      case "user_fonts_updated":
        state.userFonts = msg.user_fonts || state.userFonts;
        applyFonts();
        state.activeFontPrefsApi?.updateLists?.({
          userFonts: state.userFonts,
        });
        break;
      case "system_fonts_listed":
        state.systemFonts = msg.fonts || state.systemFonts;
        state.loadingSystemFonts = false;
        state.activeFontPrefsApi?.updateLists?.({
          systemFonts: state.systemFonts,
          loadingSystemFonts: false,
        });
        break;
      case "i18n_updated":
        if (I18n && msg.i18n) {
          I18n.init(msg.i18n);
          state.i18nPayload = msg.i18n;
          document.documentElement.lang = I18n.getLocale();
          document.documentElement.dir = I18n.getDir();
          I18n.applyDom(document);
          renderToolbar();
          renderStatusBar();
          const prefsModal = document.getElementById("prefs-modal");
          if (prefsModal && !prefsModal.classList.contains("hidden")) {
            const activeTabBtn = prefsModal.querySelector(
              ".prefs-nav-btn[aria-current='page'], .prefs-nav-btn.active",
            );
            const activeTab = activeTabBtn?.getAttribute("data-prefs-tab") || "language";
            openPrefs(activeTab, true);
          }
        }
        break;
      case "update_result":
        state.updateResult = msg.result || null;
        UI?.setUpdateResult?.(msg.result);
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

  document.addEventListener("visibilitychange", syncRamTimer);

  applyZoom();
  applySidebar();
  applyFonts();
  renderToolbar();
  renderStatusBar();
  syncRamTimer();
  postIpc({ action: "ready" });
})();
