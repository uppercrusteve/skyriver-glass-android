/* ============================================================
   GlassShell — liquid glass overlay runtime (injected by OverlayInjector)
   Exposes window.__glass = { boot, setProgress, setInsets, setTheme,
                              onPageStarted, setPageUrl, toast }
   Additive only: it never modifies nodes owned by the page.
   ============================================================ */
(function () {
  'use strict';
  if (window.__glass && window.__glass.__version === '1.0.0') return; // already installed in this document

  var NS = '__gls';
  var ICONS = {
    back: '<path d="M15 18l-6-6 6-6"/>',
    forward: '<path d="M9 18l6-6-6-6"/>',
    reload: '<path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
    share: '<path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><path d="M16 6l-4-4-4 4"/><path d="M12 2v13"/>',
    home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    orb: '<circle cx="12" cy="12" r="9"/><path d="M8.5 10.5a4 4 0 0 1 3-3"/>',
    external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6"/><path d="M10 14L21 3"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><path d="M1 1l22 22"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>'
  };

  function svg(name) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  }

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  // ----------------------------------------------------------- bridge (native or mock)
  function bridge() {
    if (window.GlassBridge) return window.GlassBridge;
    // Desktop preview fallback so the layer can be tested outside the app.
    if (!window.__glsMockBridge) {
      window.__glsMockBridge = {
        back: function () { console.log('[glass] back'); history.back(); },
        forward: function () { console.log('[glass] forward'); history.forward(); },
        reload: function () { console.log('[glass] reload'); location.reload(); },
        stop: function () { console.log('[glass] stop'); },
        home: function () { console.log('[glass] home'); },
        share: function () { console.log('[glass] share'); },
        copy: function (t) { console.log('[glass] copy', t); try { navigator.clipboard && navigator.clipboard.writeText(t); } catch (e) {} },
        openExternal: function (u) { console.log('[glass] openExternal', u); },
        haptic: function () {},
        getState: function () { return JSON.stringify({ canGoBack: history.length > 1, canGoForward: false, versionName: 'preview' }); }
      };
    }
    return window.__glsMockBridge;
  }

  function safeCall(name, arg) {
    try { return bridge()[name](arg); } catch (e) { return null; }
  }
  function state() {
    try { return JSON.parse(safeCall('getState') || '{}') || {}; } catch (e) { return {}; }
  }

  // ----------------------------------------------------------- runtime state
  var cfg = { toolbarAutoHide: true, themeChallengePage: true, frameTurnstile: true, refraction: false, debug: false };
  var root, bar, orb, progress, cfcard, sheet, scrim, toastEl, reloadBtn;
  var collapsed = false;
  var hiddenByScroll = false;
  var hiddenByKeyboard = false;
  var lastY = null;
  var lastScrollTime = 0;
  var progressDoneTimer = null;
  var toastTimer = null;
  var cfState = 'none';
  var currentUrl = '';
  var themeLocked = false;
  var themeTimer = null;

  try { collapsed = localStorage.getItem('__gls_collapsed') === '1'; } catch (e) {}

  // ----------------------------------------------------------- Cloudflare detection
  function detectCloudflare() {
    var title = (document.title || '').toLowerCase();
    var href = location.href.toLowerCase();
    if (/attention required/.test(title)) return 'blocked';
    if (href.indexOf('/cdn-cgi/challenge-platform') !== -1) return 'challenge';
    if (/just a moment|请稍候|正在验证|verifying|moment.../.test(title)) return 'challenge';
    // Only look at text when the managed-challenge markup is present (keeps this cheap on normal pages).
    if (document.querySelector('#challenge-form, #challenge-running, [id^="cf-chl"]')) {
      var body = document.body ? (document.body.innerText || '').slice(0, 2000).toLowerCase() : '';
      if (/verifying|security check|human|验证|真人/.test(body)) return 'challenge';
    }
    return 'none';
  }

  function applyCfState() {
    if (!root) return;
    var next = cfg.themeChallengePage ? detectCloudflare() : 'none';
    if (next === cfState) return;
    cfState = next;
    root.setAttribute('data-gls-cf', next);
    var html = document.documentElement;
    if (next === 'none') html.removeAttribute('data-gls-cf'); else html.setAttribute('data-gls-cf', next);
    if (cfcard) {
      cfcard.querySelector('span').textContent = next === 'blocked'
        ? '访问被 Cloudflare 拦截 · 请稍后重试'
        : '安全验证中 · 请完成页面中的人机验证';
      cfcard.setAttribute('data-gls-on', next === 'none' ? '0' : '1');
    }
  }

  // ----------------------------------------------------------- toolbar visibility
  function refreshVisibility() {
    if (!bar) return;
    if (cfcard) cfcard.setAttribute('data-gls-low', collapsed ? '1' : '0');
    var show = !collapsed && !hiddenByKeyboard && (!hiddenByScroll || !cfg.toolbarAutoHide);
    bar.setAttribute('data-gls-collapsed', collapsed ? '1' : '0');
    bar.setAttribute('data-gls-hidden', (!collapsed && !show) ? '1' : '0');
    if (orb) orb.setAttribute('data-gls-on', collapsed ? '1' : '0');
  }

  function onScrollDirection(down) {
    var now = Date.now();
    if (now - lastScrollTime < 80) return; // throttle bursty events
    lastScrollTime = now;
    if (hiddenByScroll === down) return;
    hiddenByScroll = down;
    refreshVisibility();
  }

  function bindScrollSensors() {
    var lastTouchY = null;
    document.addEventListener('touchstart', function (e) {
      if (e.touches && e.touches.length === 1) lastTouchY = e.touches[0].clientY;
    }, { passive: true, capture: true });
    document.addEventListener('touchmove', function (e) {
      if (lastTouchY == null || !e.touches || e.touches.length !== 1) return;
      var y = e.touches[0].clientY;
      var dy = lastTouchY - y;
      if (Math.abs(dy) > 18) { onScrollDirection(dy > 0); lastTouchY = y; }
    }, { passive: true, capture: true });
    document.addEventListener('touchend', function () { lastTouchY = null; }, { passive: true, capture: true });
    document.addEventListener('touchcancel', function () { lastTouchY = null; }, { passive: true, capture: true });

    // Inner scrollers also fire scroll events (they don't bubble, so listen in capture phase).
    document.addEventListener('scroll', function (e) {
      var t = e.target === document ? (document.scrollingElement || document.documentElement) : e.target;
      if (!t || t.scrollTop === undefined || t.scrollTop === null) return;
      var y = t.scrollTop;
      if (lastY !== null && Math.abs(y - lastY) > 6) onScrollDirection(y > lastY);
      lastY = y;
    }, { passive: true, capture: true });

    if (window.visualViewport) {
      var baseHeight = window.visualViewport.height;
      window.visualViewport.addEventListener('resize', function () {
        var h = window.visualViewport.height;
        hiddenByKeyboard = (baseHeight - h) > 120;
        if (!hiddenByKeyboard) baseHeight = Math.max(baseHeight, h);
        refreshVisibility();
      });
    }
  }

  // ----------------------------------------------------------- navigation state
  function refreshNavState() {
    if (!bar) return;
    var s = state();
    bar.querySelector('[data-act="back"]').setAttribute('data-gls-disabled', s.canGoBack ? '0' : '1');
    bar.querySelector('[data-act="forward"]').setAttribute('data-gls-disabled', s.canGoForward ? '0' : '1');
  }

  // ----------------------------------------------------------- UI construction
  function build() {
    if (root && root.isConnected) return;
    if (!document.documentElement) return; // nothing to attach to yet; the next page hook retries

    root = el('div', NS + '-root');
    root.setAttribute('data-gls-cf', 'none');
    root.setAttribute('data-gls-refract', cfg.refraction ? '1' : '0');

    progress = el('div', NS + '-progress');
    progress.appendChild(el('i'));
    progress.setAttribute('data-gls-on', '0');

    cfcard = el('div', NS + '-cfcard __gls-glass', '<div class="__gls-ring"></div><span></span>');
    cfcard.setAttribute('data-gls-on', '0');

    bar = el('div', NS + '-bar __gls-glass');
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', '应用工具栏');
    var buttons = [
      ['back', '后退'], ['forward', '前进'], ['reload', '刷新或停止'],
      null,
      ['share', '分享'], ['home', '首页'], ['more', '更多']
    ];
    buttons.forEach(function (b) {
      if (!b) { bar.appendChild(el('span', NS + '-sep')); return; }
      var btn = el('button', NS + '-btn ' + NS + '-btn-' + b[0], svg(b[0]));
      btn.type = 'button';
      btn.setAttribute('data-act', b[0]);
      btn.setAttribute('aria-label', b[1]);
      btn.addEventListener('click', function (ev) { ev.preventDefault(); onAction(b[0]); });
      if (b[0] === 'reload') reloadBtn = btn;
      bar.appendChild(btn);
    });
    bar.addEventListener('pointermove', function (e) {
      var r = bar.getBoundingClientRect();
      bar.style.setProperty('--gls-mx', (((e.clientX - r.left) / r.width) * 100).toFixed(1) + '%');
    });
    bar.addEventListener('contextmenu', function (e) { e.preventDefault(); setCollapsed(!collapsed); });
    var lpTimer = null, lpX = 0, lpY = 0;
    bar.addEventListener('touchstart', function (e) {
      lpTimer = setTimeout(function () { setCollapsed(true); safeCall('haptic', true); }, 650);
      lpX = e.touches[0].clientX; lpY = e.touches[0].clientY;
    }, { passive: true });
    bar.addEventListener('touchend', function () { clearTimeout(lpTimer); }, { passive: true });
    bar.addEventListener('touchmove', function (e) {
      if (Math.abs(e.touches[0].clientX - lpX) > 10 || Math.abs(e.touches[0].clientY - lpY) > 10) clearTimeout(lpTimer);
    }, { passive: true });

    orb = el('div', NS + '-orb __gls-glass', svg('orb'));
    orb.setAttribute('aria-label', '展开工具栏');
    orb.addEventListener('click', function () { setCollapsed(false); safeCall('haptic', false); });

    scrim = el('div', NS + '-scrim');
    scrim.setAttribute('data-gls-on', '0');
    scrim.addEventListener('click', closeSheet);

    sheet = el('div', NS + '-sheet __gls-glass');
    sheet.setAttribute('data-gls-on', '0');
    sheet.appendChild(el('span', NS + '-sheet-title', '操作'));
    addSheetItem('external', '在浏览器中打开', function () { if (currentUrl) safeCall('openExternal', currentUrl); });
    addSheetItem('copy', '复制当前链接', function () { if (currentUrl) { safeCall('copy', currentUrl); toast('已复制链接'); } });
    addSheetItem('reload', '刷新页面', function () { safeCall('reload'); });
    addSheetItem('home', '回到首页', function () { safeCall('home'); });
    sheet.appendChild(el('hr'));
    addSheetItem('eyeOff', '收起工具栏', function () { setCollapsed(true); }, 'eye-toggle');
    addSheetItem('info', '关于 GlassShell', function () { toast('GlassShell ' + (state().versionName || '') + ' · 液态玻璃网页壳'); });

    toastEl = el('div', NS + '-toast __gls-glass');
    toastEl.setAttribute('data-gls-on', '0');

    [progress, cfcard, bar, orb, scrim, sheet, toastEl].forEach(function (n) { root.appendChild(n); });
    mount();
    refreshVisibility();
    syncSheetToggleLabel();
  }

  function mount() {
    var host = document.documentElement || document.body;
    if (!host) return;
    host.appendChild(root);
    // Re-attach if a framework wipes the document root's children.
    if (!mount.observer && window.MutationObserver) {
      mount.observer = new MutationObserver(function () {
        if (root && !root.isConnected) host.appendChild(root);
      });
      mount.observer.observe(host, { childList: true });
    }
  }

  function addSheetItem(icon, label, fn, extra) {
    var item = el('div', NS + '-item', svg(icon) + '<span>' + label + '</span>');
    item.setAttribute('role', 'button');
    if (extra) item.setAttribute('data-gls-item', extra);
    item.addEventListener('click', function () { closeSheet(); fn(); });
    sheet.appendChild(item);
  }

  function syncSheetToggleLabel() {
    var item = sheet && sheet.querySelector('[data-gls-item="eye-toggle"]');
    if (!item) return;
    item.querySelector('svg').outerHTML = svg(collapsed ? 'eye' : 'eyeOff');
    item.querySelector('span').textContent = collapsed ? '显示工具栏' : '收起工具栏';
  }

  function setCollapsed(v) {
    collapsed = !!v;
    try { localStorage.setItem('__gls_collapsed', collapsed ? '1' : '0'); } catch (e) {}
    refreshVisibility();
    syncSheetToggleLabel();
  }

  function openSheet() {
    scrim.setAttribute('data-gls-on', '1');
    sheet.setAttribute('data-gls-on', '1');
    safeCall('haptic', false);
  }
  function closeSheet() {
    if (!scrim) return;
    scrim.setAttribute('data-gls-on', '0');
    sheet.setAttribute('data-gls-on', '0');
  }

  function onAction(act) {
    safeCall('haptic', false);
    switch (act) {
      case 'back': safeCall('back'); break;
      case 'forward': safeCall('forward'); break;
      case 'reload':
        if (progress.getAttribute('data-gls-loading') === '1') safeCall('stop'); else safeCall('reload');
        break;
      case 'share': safeCall('share'); break;
      case 'home': safeCall('home'); break;
      case 'more': openSheet(); break;
    }
    setTimeout(refreshNavState, 150);
  }

  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.setAttribute('data-gls-on', '1');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.setAttribute('data-gls-on', '0'); }, 1800);
  }

  // ----------------------------------------------------------- adaptive light / dark material
  function parseColor(str) {
    if (!str) return null;
    var m = str.match(/-?\d*\.?\d+/g);
    if (!m || m.length < 3) return null;
    var r = +m[0], g = +m[1], b = +m[2];
    var a = m.length >= 4 ? +m[3] : 1;
    return { r: r, g: g, b: b, a: a };
  }

  function luminance(c) {
    return (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255;
  }

  function isOverlay(el) {
    return !!(el && el.closest && el.closest('.' + NS + '-root'));
  }

  /** Walk up from a page element to the first meaningful background. */
  function resolveBackground(start) {
    var node = start;
    while (node && node !== document.documentElement.parentElement) {
      var cs;
      try { cs = getComputedStyle(node); } catch (e) { return null; }
      // A solid base colour wins even when a watermark/pattern image sits on the same element.
      var c = parseColor(cs.backgroundColor);
      if (c && c.a >= 0.55) return c;
      if (cs.backgroundImage && cs.backgroundImage !== 'none') return 'image'; // photo/gradient
      node = node.parentElement;
    }
    return null;
  }

  /** Sample what actually sits BEHIND the toolbar; null when unknown (photos/video). */
  function estimateBackdrop() {
    if (!bar || !bar.isConnected) return null;
    var r = bar.getBoundingClientRect();
    if (!r.height) return null;
    var y = r.top + r.height / 2;
    var xs = [r.left + r.width * 0.2, r.left + r.width * 0.5, r.left + r.width * 0.8];
    var votes = { dark: 0, light: 0 };
    var known = false;
    for (var i = 0; i < xs.length; i++) {
      var stack = document.elementsFromPoint(xs[i], y) || [];
      var picked = null, pageEl = null;
      for (var s = 0; s < stack.length; s++) {
        if (isOverlay(stack[s])) continue;
        var bg = resolveBackground(stack[s]);
        if (bg) { picked = bg; pageEl = stack[s]; break; }
      }
      if (picked === 'image') { known = true; continue; }
      if (picked) {
        known = true;
        if (luminance(picked) > 0.62) votes.light++; else votes.dark++;
        log('sample', Math.round(xs[i]) + ',' + Math.round(y), pageEl.tagName + '.' + (pageEl.className || ''), picked.r + '/' + picked.g + '/' + picked.b);
      }
    }
    if (!known) return { dark: true };
    return { dark: votes.dark >= votes.light };
  }

  function log() {
    if (!cfg.debug) return;
    if (window.console && console.log) {
      try { console.log.apply(console, ['[glass-theme]'].concat(Array.prototype.slice.call(arguments))); } catch (e) {}
    }
  }

  function applyAutoTheme() {
    if (themeLocked || !root) return;
    if (!bar || !bar.isConnected) return;
    var est = estimateBackdrop();
    if (!est) { log('no estimate'); return; }
    var current = root.getAttribute('data-gls-theme');
    var next = est.dark ? 'dark' : 'light';
    log('apply', current, '->', next, JSON.stringify(est));
    if (current !== next) root.setAttribute('data-gls-theme', next);
  }

  function scheduleTheme() {
    clearTimeout(themeTimer);
    themeTimer = setTimeout(applyAutoTheme, 260);
  }

  // ----------------------------------------------------------- CSS installation
  var styleEl = null, adoptedSheet = null;
  function installCss(css) {
    if (!css) return;
    if (!document.documentElement) return; // document is being torn down (e.g. challenge page reloading)
    if (adoptedSheet) return; // constructed sheets survive head rewrites
    if (styleEl && styleEl.isConnected) return;
    styleEl = document.createElement('style');
    styleEl.setAttribute('data-' + NS, 'overlay');
    styleEl.textContent = css;
    (document.head || document.documentElement).appendChild(styleEl);
    var ok = true;
    try { ok = !!styleEl.sheet; } catch (e) { ok = true; }
    if (!ok && window.CSSStyleSheet && CSSStyleSheet.prototype.replaceSync) {
      // Inline styles were blocked by a CSP: use a constructed sheet (CSSOM is not subject to CSP).
      try {
        adoptedSheet = new CSSStyleSheet();
        adoptedSheet.replaceSync(css);
        document.adoptedStyleSheets = Array.prototype.slice.call(document.adoptedStyleSheets || []).concat([adoptedSheet]);
        if (styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
        styleEl = null;
      } catch (e) { /* nothing more we can do */ }
    }
  }

  // ----------------------------------------------------------- page hooks
  var cfTimer = null;
  function startCfWatch() {
    clearInterval(cfTimer);
    var ticks = 0;
    cfTimer = setInterval(function () {
      applyCfState();
      if (++ticks > 150 && cfState !== 'challenge') { clearInterval(cfTimer); cfTimer = null; } // ~2 min then stop polling
    }, 800);
    applyCfState();
  }

  // ----------------------------------------------------------- public API
  var api = {
    __version: '1.0.0',
    boot: function (css, config) {
      if (config) {
        Object.keys(config).forEach(function (k) { if (k in cfg) cfg[k] = config[k]; });
        if (config.versionName) api.versionName = config.versionName;
      }
      installCss(css);
      build();
      if (root) root.setAttribute('data-gls-refract', cfg.refraction ? '1' : '0');
      if (!api.__bound) {
        api.__bound = true;
        bindScrollSensors();
        if (window.MutationObserver && document.head) {
          new MutationObserver(applyCfState).observe(document.head, { childList: true, subtree: true, characterData: true });
        }
      }
      startCfWatch();
      refreshNavState();
      refreshVisibility();
      applyAutoTheme();
      document.addEventListener('scroll', scheduleTheme, { passive: true, capture: true });
    },
    setProgress: function (p) {
      if (!progress) return;
      p = Math.max(0, Math.min(100, +p || 0));
      progress.firstChild.style.width = p + '%';
      var loading = p < 100;
      progress.setAttribute('data-gls-on', loading ? '1' : '0');
      if (bar) {
        bar.setAttribute('data-gls-loading', loading ? '1' : '0');
        if (reloadBtn) reloadBtn.innerHTML = loading ? svg('stop') : svg('reload');
      }
      if (!loading) {
        clearTimeout(progressDoneTimer);
        progressDoneTimer = setTimeout(function () { progress.firstChild.style.width = '0%'; }, 400);
        setTimeout(refreshNavState, 100);
      }
    },
    setInsets: function (i) {
      if (!root || !i) return;
      ['top', 'right', 'bottom', 'left'].forEach(function (k) {
        root.style.setProperty('--gls-inset-' + k, ((+i[k] || 0)) + 'px');
      });
    },
    setTheme: function (t) {
      if (!root || !t) return;
      if (t.auto) { themeLocked = false; applyAutoTheme(); return; }
      if (typeof t.dark === 'boolean') {
        themeLocked = true;
        root.setAttribute('data-gls-theme', t.dark ? 'dark' : 'light');
      }
    },
    onPageStarted: function () {
      hiddenByScroll = false;
      refreshVisibility();
      applyCfState();
    },
    setPageUrl: function (url) {
      currentUrl = url || location.href;
      refreshNavState();
      applyCfState();
      startCfWatch();
      scheduleTheme();
    },
    toast: toast,
    openSheet: openSheet,
    closeSheet: closeSheet,
    setCollapsed: setCollapsed
  };
  window.__glass = api;
})();
