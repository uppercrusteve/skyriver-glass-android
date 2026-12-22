/* ==========================================================================
   天河助手 — iOS 26 Liquid Glass 原生顺滑交互与美学逻辑引擎
   ========================================================================== */
(function () {
  'use strict';

  var DEFAULT_HOSTS = ['https://skyriver.icu', 'https://www.skyriver.top', 'https://yyds.skyriver.top'];
  var HOST_OPTIONS = [
    { value: 'https://skyriver.icu', label: 'skyriver.icu · 推荐', sub: '高可用备用节点 · 默认推荐' },
    { value: 'https://www.skyriver.top', label: 'www.skyriver.top · 主站', sub: '官方主域名节点' },
    { value: 'https://yyds.skyriver.top', label: 'yyds.skyriver.top · 专线', sub: '高频批量对接专用域名' }
  ];

  var LS_SETTINGS = 'th_settings';
  var LS_ACCOUNTS = 'th_accounts';
  var LS_THEME = 'th_theme';
  var LS_RECENT_PRODUCTS = 'th_recent_products';
  var LS_DRAFT = 'th_deal_draft';
  var LS_SERVICE_TAB = 'th_service_tab';
  var LS_RECENTS = 'th_service_recents';

  var settings = load(LS_SETTINGS, { uid: '', key: '', platform: '', host: '', siteUser: '', sitePass: '', siteAuto: true });
  if (typeof settings.siteAuto !== 'boolean') settings.siteAuto = true;
  var accounts = load(LS_ACCOUNTS, []);
  var recentProducts = load(LS_RECENT_PRODUCTS, []);
  var draft = load(LS_DRAFT, { school: '' });
  var themePref = load(LS_THEME, 'system');
  var workingHost = settings.host || '';
  var busy = {};

  function load(key, def) {
    try { var v = JSON.parse(localStorage.getItem(key) || 'null'); return v == null ? def : v; } catch (e) { return def; }
  }
  function save(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function haptic(heavy) {
    try {
      if (window.GlassBridge && typeof window.GlassBridge.haptic === 'function') {
        window.GlassBridge.haptic(!!heavy);
      } else if (navigator.vibrate) {
        navigator.vibrate(heavy ? 18 : 8);
      }
    } catch (e) {}
  }

  /* ==========================================================================
     乐跑 · 强国 单页工作台
     ========================================================================== */
  var runIcon = '<svg viewBox="0 0 24 24"><circle cx="14" cy="4.4" r="3.4"/><path d="M9.4 21l2.2-5.3-2.3-2.2.9-4.6 3.1 1.7 3.4 1.2"/><path d="M10.6 8.9L8 11 5.4 10.1"/><path d="M14 16.4L17.4 21"/><path d="M10.1 13.6L6.9 17"/></svg>';
  var flagIcon = '<svg viewBox="0 0 24 24"><path d="M5 21V3.8"/><path d="M5 4.5c4.6-3 7.6 2.6 13.5-.3v8.6C12.6 15.6 9.6 10 5 13z"/></svg>';
  var cloudIcon = '<svg viewBox="0 0 24 24"><path d="M7.2 18.5h10.2a3.6 3.6 0 0 0 .5-7.16 5.7 5.7 0 0 0-11.1-1.1A4.2 4.2 0 0 0 7.2 18.5z"/><path d="M9.6 15l2 2 4-4.5"/></svg>';
  var listIcon = '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>';
  var shieldIcon = '<svg viewBox="0 0 24 24"><path d="M12 22s8-3.4 8-9.2V5.4L12 2 4 5.4v7.4C4 18.6 12 22 12 22z"/><path d="M8.6 12l2.2 2.2 4.6-4.6"/></svg>';
  var sparkIcon = '<svg viewBox="0 0 24 24"><path d="M12 3l2 5.4 5.4 2-5.4 2L12 18l-2-5.6-5.4-2 5.4-2z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/></svg>';
  var schoolIcon = '<svg viewBox="0 0 24 24"><path d="M12 3L2 8l10 5 10-5-10-5z"/><path d="M6 10.5v5.5c0 1.8 2.7 3.2 6 3.2s6-1.4 6-3.2v-5.5"/></svg>';
  var bikeIcon = '<svg viewBox="0 0 24 24"><circle cx="5.5" cy="17" r="3.5"/><circle cx="18.5" cy="17" r="3.5"/><path d="M5.5 17l3.4-7h5.4l3.2 7M9 10l2.2 7M8 6h3.4"/></svg>';
  var targetIcon = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/></svg>';
  var briefcaseIcon = '<svg viewBox="0 0 24 24"><rect x="3" y="7.5" width="18" height="12.5" rx="2.5"/><path d="M9 7.5V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2.5M3 12h18"/></svg>';

  var SERVICES = {
    run: [
      { route: 'ldrun.php', title: '雷电乐跑 / 乐健', sub: '步道乐跑、乐健运动，多件套稳定交单', tags: ['推荐', '热门'], icon: runIcon, tone: 'bg-blue', hot: true },
      { route: 'lufei.php', title: '路飞 zfb 阳光跑', sub: '支付宝阳光跑专项，出单快', tags: ['推荐'], icon: sparkIcon, tone: 'bg-indigo', hot: true },
      { route: 'kdb_sdxy_iframe', title: 'KDB 闪动校园', sub: '闪动校园运动任务', tags: ['推荐'], icon: schoolIcon, tone: 'bg-teal', hot: true },
      { route: 'pojie.php', title: '破界运动', sub: '多平台运动组合，九件套', tags: ['九件套'], icon: shieldIcon, tone: 'bg-purple' },
      { route: 'syy_iframe', title: '爽歪歪运动', sub: '十件套综合运动平台', tags: ['十件套'], icon: bikeIcon, tone: 'bg-orange' },
      { route: 'juzi_run.php', title: '橘子运动', sub: '五件套运动任务', tags: ['五件套'], icon: targetIcon, tone: 'bg-green' },
      { route: 'xt_xd', title: '星途运动', sub: '十一件套提交与订单跟踪', tags: ['下单', '订单'], icon: sparkIcon, tone: 'bg-blue', extra: [{ route: 'xt_dd', label: '订单列表' }, { route: 'xt_gd', label: '工单' }] },
      { route: 'w_index', title: '鲸鱼运动九合一', sub: '官方单页，多项目一次处理', tags: ['九合一'], icon: starIcon(), tone: 'bg-indigo' },
      { route: 'jybdlp', title: '鲸鱼步道乐跑', sub: '步道乐跑旧四件套', tags: ['步道乐跑'], icon: runIcon, tone: 'bg-teal' },
      { route: 'pglp', title: '盘古乐跑', sub: '盘古乐跑专项通道', tags: ['乐跑'], icon: runIcon, tone: 'bg-orange' },
      { route: 'pglp2', title: '盘古小程序乐跑', sub: '小程序端乐跑任务', tags: ['小程序'], icon: targetIcon, tone: 'bg-purple' },
      { route: 'ss', title: 'SS 运动世界', sub: '新版综合下单，支持订单与账号管理', tags: ['新版'], icon: bikeIcon, tone: 'bg-blue', extra: [{ route: 'ss_order', label: '订单列表' }, { route: 'ss_accounts', label: '账号管理' }] },
      { route: 'youmayundong', title: '宥马运动', sub: '宥马健身运动任务', tags: ['运动'], icon: schoolIcon, tone: 'bg-green' },
      { route: 'xm', title: '小米运动', sub: '小米运动下单（旧版入口）', tags: ['旧版'], icon: sparkIcon, tone: 'bg-orange', extra: [{ route: 'xm_order', label: '订单列表' }] }
    ],
    study: [
      { route: 'tutuqg', title: '图图强国', sub: '交单、查分、同步分数与订单管理', tags: ['推荐', '时间闸'], icon: flagIcon, tone: 'bg-red', hot: true },
      { route: 'ysh_xd', title: '云控强国 · 下单', sub: '强国学习任务提交', tags: ['下单'], icon: cloudIcon, tone: 'bg-blue', extra: [{ route: 'ysh_dd', label: '订单列表' }] },
      { route: 'ysh_dd', title: '云控强国 · 订单', sub: '查看云控强国订单进度', tags: ['订单'], icon: listIcon, tone: 'bg-teal' },
      { route: 'jz_dd', title: '军职在线', sub: '军职在线课程与订单', tags: ['课程'], icon: briefcaseIcon, tone: 'bg-indigo' }
    ]
  };

  function starIcon() {
    return '<svg viewBox="0 0 24 24"><path d="M12 3.2l2.6 5.5 6 .8-4.4 4.2 1.1 5.9L12 16.8l-5.3 2.8 1.1-5.9-4.4-4.2 6-.8z"/></svg>';
  }

  var serviceTab = load(LS_SERVICE_TAB, 'run') === 'study' ? 'study' : 'run';
  var siteState = { state: 'checking', msg: '' };
  var lastSiteCheck = 0;
  var siteCheckToken = 0;
  var recents = load(LS_RECENTS, []);

  function bridgeAvailable() { return !!(window.GlassBridge && window.GlassBridge.openService); }

  function setSiteUI(state, msg) {
    siteState = { state: state, msg: msg || '' };
    var text = $('siteBadgeText');
    var status = $('heroStatus');
    var acc = $('heroAccountText');
    var session = $('heroSession');
    var btn = $('btnSiteLogin');
    if (!text || !status || !btn) return;
    status.className = 'hero-status ' + (state === 'ok' ? 'ok' : state === 'fail' ? 'fail' : state === 'checking' ? 'checking' : 'warn');
    var user = settings.siteUser || '未绑定账号';
    if (state === 'ok') {
      text.textContent = '会话安全';
      if (acc) acc.textContent = user;
      if (session) session.textContent = '加密连接';
      btn.hidden = true;
    } else if (state === 'checking') {
      text.textContent = '检查中';
      if (acc) acc.textContent = user;
      if (session) session.textContent = msg || '正在确认会话…';
      btn.hidden = true;
    } else if (state === 'nobridge') {
      text.textContent = '预览模式';
      if (acc) acc.textContent = '网页预览';
      if (session) session.textContent = '未连接 App';
      btn.hidden = true;
    } else if (state === 'fail') {
      text.textContent = '登录失败';
      if (acc) acc.textContent = user;
      if (session) session.textContent = msg || '可重试或手动登录';
      btn.hidden = false;
      btn.textContent = '重新登录';
    } else {
      text.textContent = '未登录';
      if (acc) acc.textContent = user;
      if (session) session.textContent = msg || '登录后直达全部平台';
      btn.hidden = false;
      btn.textContent = '登录站点';
    }
    var primary = $('heroPrimary');
    if (primary) {
      primary.classList.toggle('light', btn.hidden);
      primary.classList.toggle('ghost', !btn.hidden);
    }
  }

  function applySiteAccountToNative() {
    try {
      if (window.GlassBridge && window.GlassBridge.setSiteAccount) {
        window.GlassBridge.setSiteAccount(settings.siteUser || '', settings.sitePass || '', settings.siteAuto !== false);
      }
    } catch (e) {}
  }

  function checkSite(manual) {
    if (!manual && Date.now() - lastSiteCheck < 15000) return;
    lastSiteCheck = Date.now();
    if (manual) haptic(false);
    if (!bridgeAvailable()) { setSiteUI('nobridge'); return; }
    setSiteUI('checking');
    var token = ++siteCheckToken;
    setTimeout(function () {
      if (token === siteCheckToken && siteState.state === 'checking') {
        setSiteUI('warn', '会话检测较慢，可直接登录或打开服务');
      }
    }, 5000);
    try {
      window.GlassBridge.checkSite();
    } catch (e) { setSiteUI('warn', '状态检测不可用'); }
  }

  function loginSite(manual) {
    if (manual) haptic(true);
    if (!bridgeAvailable()) {
      openService('index', '天河站点');
      return;
    }
    if (!settings.siteUser || !settings.sitePass) {
      switchView('settings');
      toast('请先在设置里填写站点账号和密码', 'warn');
      return;
    }
    applySiteAccountToNative();
    setSiteUI('checking', '正在识别验证码…');
    try {
      window.GlassBridge.loginSite(settings.siteUser, settings.sitePass);
    } catch (e) { setSiteUI('fail', '登录请求失败'); }
  }

  window.__onSiteAuth = function (payload) {
    siteCheckToken++;
    var data = {};
    try { data = typeof payload === 'string' ? JSON.parse(payload) : (payload || {}); } catch (e) {}
    if (data.ok) setSiteUI('ok');
    else setSiteUI(data.state === 'need_manual' ? 'warn' : 'fail', data.msg || '');
  };

  /* ---------------- 服务目录与最近使用 ---------------- */
  function findService(route) {
    var groups = [SERVICES.run, SERVICES.study];
    for (var g = 0; g < groups.length; g++) {
      for (var i = 0; i < groups[g].length; i++) {
        if (groups[g][i].route === route) return groups[g][i];
      }
    }
    return null;
  }

  function rememberService(item) {
    recents = recents.filter(function (r) { return r.route !== item.route; });
    recents.unshift({ route: item.route, title: item.title });
    recents = recents.slice(0, 5);
    save(LS_RECENTS, recents);
    renderRecents();
  }

  function renderRecents() {
    var strip = $('recentsStrip');
    var box = $('recentsChips');
    if (!strip || !box) return;
    var valid = recents.filter(function (r) { return findService(r.route); }).slice(0, 4);
    strip.hidden = !valid.length;
    if (!valid.length) return;
    box.innerHTML = valid.map(function (r) {
      var item = findService(r.route);
      if (!item) return '';
      return '<button class="recent-svc" type="button" data-route="' + esc(item.route) + '" data-title="' + esc(item.title) + '">' +
        '<span class="r-ico ' + esc(item.tone) + '">' + item.icon + '</span><span>' + esc(item.title) + '</span></button>';
    }).join('');
  }

  function renderHero() {
    var isRun = serviceTab === 'run';
    var hero = $('motionHero');
    var count = (SERVICES[serviceTab] || []).length;
    if (!hero) return;
    hero.classList.toggle('study', !isRun);
    $('heroKicker').textContent = isRun ? '天河 · 运动通行证' : '天河 · 强国任务台';
    $('heroTitle').textContent = isRun ? '今天也去跑一圈' : '把强国学习交给时间';
    $('heroSub').textContent = isRun
      ? '步道乐跑、闪动校园与综合运动平台，均已适配手机页面。'
      : '图图、云控与军职在线，任务与订单进度一站处理。';
    $('heroPills').innerHTML = (isRun ? ['安全会话', count + ' 个平台', '手机适配'] : ['安全会话', count + ' 个服务', '订单可查'])
      .map(function (t) { return '<span class="hero-pill">' + esc(t) + '</span>'; }).join('');
    $('serviceCount').textContent = count;
  }

  function renderServices() {
    var tab = serviceTab;
    var list = SERVICES[tab] || [];
    var isRun = tab === 'run';
    renderHero();
    var head = '<div class="service-section-head"><span class="service-section-title">' + (isRun ? '推荐与全部平台' : '强国服务') + '</span><span class="service-note">' + list.length + ' 个入口 · 站内打开</span></div>';
    $('serviceArea').innerHTML = head + '<div class="svc-grid ' + tab + '">' + list.map(function (item, idx) {
      return serviceCard(item, idx, tab);
    }).join('') + '</div>';
    document.querySelectorAll('#serviceSegmented .seg-btn').forEach(function (b) {
      var active = b.getAttribute('data-service-tab') === tab;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    save(LS_SERVICE_TAB, tab);
    requestAnimationFrame(function () { syncSegmentedThumb($('serviceSegmented')); });
  }

  function serviceCard(item, idx, tab) {
    var tags = (item.tags || []).map(function (t, i) {
      return '<span class="svc-tag' + (i === 0 && item.hot ? ' hot' : '') + '">' + esc(t) + '</span>';
    }).join('');
    var extra = (item.extra || []).map(function (ex) {
      return '<button class="svc-mini" type="button" data-route="' + esc(ex.route) + '" data-title="' + esc(ex.label) + '">' + esc(ex.label) + '</button>';
    }).join('');
    return '<div class="svc-wrap"><button class="svc-card' + (item.hot ? ' hot' : '') + (tab === 'study' ? ' study' : '') + '" type="button" data-route="' + esc(item.route) + '" data-title="' + esc(item.title) + '" style="--i:' + Math.min(idx, 9) + '">' +
      '<span class="svc-icon ' + esc(item.tone) + '">' + item.icon + '</span>' +
      '<span class="svc-main"><span class="svc-title">' + esc(item.title) + '</span><span class="svc-sub">' + esc(item.sub) + '</span>' +
      (tags ? '<span class="svc-tags">' + tags + '</span>' : '') + '</span>' +
      '<svg class="chevron svc-go" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>' +
      '</button>' +
      (extra ? '<div class="svc-extra">' + extra + '</div>' : '') + '</div>';
  }

  function selectServiceTab(tab) {
    if (tab !== 'run' && tab !== 'study') return;
    if (serviceTab === tab) return;
    haptic(false);
    serviceTab = tab;
    renderServices();
  }

  function openService(route, title) {
    haptic(false);
    var item = findService(route);
    if (item) rememberService(item);
    var url = 'https://skyriver.icu/index/' + route;
    if (window.GlassBridge && window.GlassBridge.openService) {
      try { window.GlassBridge.openService(route, title || '天河服务'); return; } catch (e) {}
    }
    window.open(url, '_blank');
  }

  function openSiteSettings() {
    haptic(false);
    switchView('settings');
    setTimeout(function () {
      var el = $('sSiteUser');
      if (el) { el.focus(); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    }, 280);
  }

  function initServiceWorkspace() {
    renderServices();
    renderRecents();
    makeDraggableSegmented($('serviceSegmented'), function (btn) {
      selectServiceTab(btn.getAttribute('data-service-tab'));
    });
    $('serviceArea').addEventListener('click', function (e) {
      var target = e.target.closest && e.target.closest('[data-route]');
      if (!target) return;
      e.stopPropagation();
      openService(target.getAttribute('data-route'), target.getAttribute('data-title'));
    });
    $('recentsChips').addEventListener('click', function (e) {
      var target = e.target.closest && e.target.closest('[data-route]');
      if (target) openService(target.getAttribute('data-route'), target.getAttribute('data-title'));
    });
    $('btnClearRecents').addEventListener('click', function (e) {
      e.stopPropagation();
      haptic(false);
      recents = []; save(LS_RECENTS, recents); renderRecents();
    });
    $('btnSiteLogin').addEventListener('click', function () { loginSite(true); });
    $('heroRefresh').addEventListener('click', function () { checkSite(true); });
    $('btnRefreshServices').addEventListener('click', function () { checkSite(true); });
    $('btnOpenSite').addEventListener('click', function () { openService('index', '天河站点'); });
    $('heroPrimary').addEventListener('click', function () {
      haptic(false);
      var seg = $('serviceSegmented');
      window.scrollTo({ top: window.scrollY + seg.getBoundingClientRect().top - 72, behavior: 'smooth' });
    });
    $('btnSiteMore').addEventListener('click', openSiteSettings);
    applySiteAccountToNative();
  }
  /* ---------------- 灵动胶囊 Toast ---------------- */
  function toast(msg, toneOrMs, ms) {
    var tone = 'info', dur = 2200;
    if (typeof toneOrMs === 'string') { tone = toneOrMs; dur = ms || 2200; }
    else if (typeof toneOrMs === 'number') { dur = toneOrMs; }
    var t = $('toast');
    t.setAttribute('data-tone', tone);
    $('toastText').textContent = msg;
    t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.hidden = true; }, dur);
  }
  window.__thToast = toast;

  function setBusy(name, on) {
    busy[name] = on;
    var btn = $('btn' + name);
    if (btn) {
      btn.disabled = on;
      if (on) {
        btn.dataset.html = btn.innerHTML;
        btn.innerHTML = '<span class="spin"></span><span>请稍候…</span>';
      } else if (btn.dataset.html) {
        btn.innerHTML = btn.dataset.html;
      }
    }
  }

  function skeletonHtml(count) {
    var s = '';
    for (var i = 0; i < (count || 2); i++) {
      s += '<div class="skel-card"><div class="skel-line w60"></div><div class="skel-line w85"></div><div class="skel-line w45"></div></div>';
    }
    return '<div class="list">' + s + '</div>';
  }

  /* ---------------- 输入框原生 iOS 清除按钮联动 ---------------- */
  function bindClearButtons() {
    document.querySelectorAll('[data-clear]').forEach(function (btn) {
      var input = $(btn.getAttribute('data-clear'));
      if (!input) return;
      function sync() { btn.hidden = !input.value; }
      input.addEventListener('input', sync);
      btn.addEventListener('click', function () {
        haptic(false);
        input.value = '';
        sync();
        input.focus();
      });
      sync();
    });
  }

  /* ---------------- iOS 大标题滚动折叠联动 ---------------- */
  var iosNav = $('iosNav');
  var navTick = false;
  window.addEventListener('scroll', function () {
    if (navTick) return;
    navTick = true;
    requestAnimationFrame(function () {
      navTick = false;
      var y = window.scrollY || document.documentElement.scrollTop || 0;
      iosNav.classList.toggle('scrolled', y > 12);
    });
  }, { passive: true });

  /* ---------------- iOS 分段控件（点击 + 按住拖动） ---------------- */
  function syncSegmentedThumb(container, offsetX) {
    if (!container) return;
    var thumb = container.querySelector('.seg-thumb');
    var btns = container.querySelectorAll('.seg-btn');
    var active = container.querySelector('.seg-btn.active');
    if (!thumb || !active || !btns.length) return;
    var idx = Array.prototype.indexOf.call(btns, active);
    var pad = 3.5;
    var w = (container.clientWidth - pad * 2) / btns.length;
    if (w <= 0) return;
    thumb.style.width = w + 'px';
    var x = typeof offsetX === 'number' ? offsetX : idx * w;
    thumb.style.transform = 'translate3d(' + x.toFixed(1) + 'px, 0, 0)';
  }

  function makeDraggableSegmented(container, onSelectBtn) {
    if (!container) return;
    var st = { active: false, pid: null, lastIdx: -1, targetIdx: 0 };
    var btns = Array.prototype.slice.call(container.querySelectorAll('.seg-btn'));
    function metrics() {
      var pad = 3.5, innerW = container.clientWidth - pad * 2;
      return { pad: pad, innerW: innerW, w: innerW / btns.length };
    }
    function update(clientX) {
      var r = container.getBoundingClientRect();
      var m = metrics();
      var rel = clientX - r.left - m.pad - m.w / 2;
      var maxX = m.innerW - m.w;
      if (rel < 0) rel *= 0.22;
      else if (rel > maxX) rel = maxX + (rel - maxX) * 0.22;
      var idx = Math.max(0, Math.min(btns.length - 1, Math.round((clientX - r.left - m.pad) / m.w - 0.5)));
      if (idx !== st.lastIdx) { st.lastIdx = idx; haptic(false); }
      st.targetIdx = idx;
      syncSegmentedThumb(container, rel);
    }
    container.addEventListener('pointerdown', function (e) {
      if (e.button && e.button !== 0) return;
      st.active = true; st.pid = e.pointerId;
      st.lastIdx = btns.findIndex(function (b) { return b.classList.contains('active'); });
      container.classList.add('dragging');
      try { container.setPointerCapture(e.pointerId); } catch (err) {}
      update(e.clientX);
    });
    container.addEventListener('pointermove', function (e) {
      if (!st.active || e.pointerId !== st.pid) return;
      update(e.clientX);
    });
    function end(e) {
      if (!st.active || (e.pointerId != null && e.pointerId !== st.pid)) return;
      st.active = false;
      container.classList.remove('dragging');
      try { container.releasePointerCapture(e.pointerId); } catch (err) {}
      var target = btns[st.targetIdx] || btns[0];
      onSelectBtn(target, st.targetIdx);
      syncSegmentedThumb(container);
    }
    container.addEventListener('pointerup', end);
    container.addEventListener('pointercancel', end);
    // Programmatic / accessibility click fallback (drag already fires pointerup).
    container.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('.seg-btn');
      if (!btn || container.classList.contains('dragging')) return;
      onSelectBtn(btn, btns.indexOf(btn));
    });
  }

  /* ---------------- 主题系统 ---------------- */
  var mediaDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');
  function resolveTheme(pref) {
    if (pref === 'system') return (mediaDark && mediaDark.matches) ? 'dark' : 'light';
    return pref === 'dark' ? 'dark' : 'light';
  }
  function applyTheme(pref) {
    themePref = pref || 'system';
    var active = resolveTheme(themePref);
    document.documentElement.setAttribute('data-theme', active);
    var meta = $('metaThemeColor');
    if (meta) meta.setAttribute('content', active === 'dark' ? '#03060E' : '#EEF3FA');
    try {
      if (window.GlassBridge && window.GlassBridge.setBarTheme) window.GlassBridge.setBarTheme(active === 'dark');
    } catch (e) {}
    document.querySelectorAll('#themeSegmented .seg-btn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-theme-opt') === themePref);
    });
    syncSegmentedThumb($('themeSegmented'));
  }
  applyTheme(themePref);
  if (mediaDark && mediaDark.addEventListener) {
    mediaDark.addEventListener('change', function () { if (themePref === 'system') applyTheme('system'); });
  }
  $('btnThemeToggle').addEventListener('click', function () {
    haptic(false);
    var cur = document.documentElement.getAttribute('data-theme');
    var next = cur === 'dark' ? 'light' : 'dark';
    save(LS_THEME, next);
    applyTheme(next);
    toast(next === 'dark' ? '已切换至深色液态玻璃' : '已切换至浅色液态玻璃', 'info', 1300);
  });
  makeDraggableSegmented($('themeSegmented'), function (btn) {
    var opt = btn.getAttribute('data-theme-opt');
    save(LS_THEME, opt);
    applyTheme(opt);
  });

  /* ---------------- iOS Sheet 景深缩放 + 下拉跟手关闭手势 ---------------- */
  function syncSheetStage() {
    var anyOpen = !$('productSheet').hidden || !$('iosPicker').hidden;
    document.documentElement.classList.toggle('sheet-open', anyOpen);
    document.body.style.overflow = anyOpen ? 'hidden' : '';
  }

  function attachPullToDismiss(dragZone, panel, mask, onDismiss) {
    if (!dragZone || !panel) return;
    var st = { active: false, pid: null, startY: 0, lastY: 0, dy: 0, t0: 0 };
    dragZone.addEventListener('pointerdown', function (e) {
      if (e.target.closest && e.target.closest('button')) return;
      st.active = true; st.pid = e.pointerId;
      st.startY = e.clientY; st.lastY = e.clientY; st.dy = 0; st.t0 = Date.now();
      panel.style.transition = 'none';
      if (mask) mask.style.transition = 'none';
      try { dragZone.setPointerCapture(e.pointerId); } catch (err) {}
    });
    dragZone.addEventListener('pointermove', function (e) {
      if (!st.active || e.pointerId !== st.pid) return;
      var dy = e.clientY - st.startY;
      if (dy < 0) dy = dy * 0.18; // rubber-band up
      st.dy = dy;
      panel.style.transform = 'translate3d(0, ' + dy.toFixed(1) + 'px, 0)';
      if (mask) mask.style.opacity = String(Math.max(0.15, 1 - dy / 420));
    });
    function finish(e) {
      if (!st.active || (e.pointerId != null && e.pointerId !== st.pid)) return;
      st.active = false;
      try { dragZone.releasePointerCapture(e.pointerId); } catch (err) {}
      var dt = Math.max(1, Date.now() - st.t0);
      var vel = st.dy / dt;
      panel.style.transition = 'transform 0.3s cubic-bezier(0.32, 0.72, 0, 1)';
      if (mask) mask.style.transition = 'opacity 0.24s ease';
      if (st.dy > 110 || (st.dy > 36 && vel > 0.55)) {
        haptic(false);
        panel.style.transform = 'translate3d(0, 100%, 0)';
        if (mask) mask.style.opacity = '0';
        setTimeout(function () {
          onDismiss();
          panel.style.transform = '';
          panel.style.transition = '';
          if (mask) { mask.style.opacity = ''; mask.style.transition = ''; }
        }, 230);
      } else {
        panel.style.transform = 'translate3d(0, 0, 0)';
        if (mask) mask.style.opacity = '1';
        setTimeout(function () {
          panel.style.transform = '';
          panel.style.transition = '';
          if (mask) { mask.style.opacity = ''; mask.style.transition = ''; }
        }, 300);
      }
    }
    dragZone.addEventListener('pointerup', finish);
    dragZone.addEventListener('pointercancel', finish);
  }

  /* ---------------- 通用 iOS 原生级底部选择器 ---------------- */
  var pickerCb = null;
  function openIosPicker(title, options, currentVal, onSelect) {
    haptic(false);
    $('pickerTitle').textContent = title;
    pickerCb = onSelect;
    $('pickerOptions').innerHTML = options.map(function (opt, i) {
      var sel = String(opt.value) === String(currentVal);
      return '<button class="ios-row clickable no-icon' + (sel ? ' selected' : '') + '" data-pidx="' + i + '" type="button">' +
        '<div class="row-stack"><div class="row-main">' + esc(opt.label) + '</div>' +
        (opt.sub ? '<div class="row-sub">' + esc(opt.sub) + '</div>' : '') + '</div>' +
        '<svg class="picker-check" viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg></button>';
    }).join('');
    $('pickerOptions')._opts = options;
    $('iosPicker').hidden = false;
    syncSheetStage();
  }
  function closeIosPicker() {
    $('iosPicker').hidden = true;
    pickerCb = null;
    syncSheetStage();
  }
  $('pickerCancel').addEventListener('click', closeIosPicker);
  $('pickerMask').addEventListener('click', closeIosPicker);
  attachPullToDismiss($('pickerDrag'), $('pickerPanel'), $('pickerMask'), closeIosPicker);

  $('pickerOptions').addEventListener('click', function (e) {
    var row = e.target.closest && e.target.closest('[data-pidx]');
    if (!row) return;
    haptic(false);
    var opt = ($('pickerOptions')._opts || [])[+row.getAttribute('data-pidx')];
    var cb = pickerCb;
    closeIosPicker();
    if (opt && cb) cb(opt);
  });

  function setHostField(val) {
    var found = HOST_OPTIONS.filter(function (o) { return o.value === val; })[0] || HOST_OPTIONS[0];
    $('sHost').value = found.value;
    $('sHostLabel').textContent = found.label;
  }
  $('btnPickHost').addEventListener('click', function () {
    openIosPicker('选择接口节点', HOST_OPTIONS, $('sHost').value, function (opt) {
      setHostField(opt.value);
    });
  });

  /* ---------------- 密码显隐与复制 ---------------- */
  document.addEventListener('click', function (e) {
    var eye = e.target.closest && e.target.closest('[data-toggle-pass]');
    if (!eye) return;
    haptic(false);
    var input = $(eye.getAttribute('data-toggle-pass'));
    if (!input) return;
    input.type = input.type === 'password' ? 'text' : 'password';
    eye.style.color = input.type === 'text' ? 'var(--tint)' : '';
  });

  function copyText(text, label) {
    haptic(false);
    var msg = label || '已复制到剪贴板';
    if (window.GlassBridge && typeof window.GlassBridge.copy === 'function') {
      try { window.GlassBridge.copy(text); toast(msg, 'ok', 1600); return; } catch (e) {}
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(msg, 'ok', 1600); }).catch(function () { fallbackCopy(text, msg); });
    } else {
      fallbackCopy(text, msg);
    }
  }
  function fallbackCopy(text, msg) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast(msg, 'ok', 1600); } catch (e) { toast('复制失败', 'bad'); }
    document.body.removeChild(ta);
  }

  /* ---------------- API 客户端 ---------------- */
  function hosts() {
    var list = [];
    if (workingHost) list.push(workingHost);
    DEFAULT_HOSTS.forEach(function (h) { if (list.indexOf(h) === -1) list.push(h); });
    return list;
  }

  function updateHostUI(text, connected) {
    $('hostChip').textContent = text;
    $('statusDot').classList.toggle('idle', !connected);
    var cleanHost = (workingHost || hosts()[0]).replace(/^https:\/\//, '');
    if ($('bentoHostName')) $('bentoHostName').textContent = cleanHost;
    if ($('walletHostTag')) $('walletHostTag').textContent = cleanHost;
  }

  function pingHost() {
    haptic(false);
    var t0 = Date.now();
    if ($('bentoPingBadge')) $('bentoPingBadge').textContent = '测速中…';
    var h = workingHost || hosts()[0];
    fetch(h + '/api.php?act=getmoney', { method: 'POST' })
      .then(function () {
        var ms = Date.now() - t0;
        if ($('bentoPingBadge')) $('bentoPingBadge').textContent = ms + ' ms';
        updateHostUI(h.replace(/^https:\/\//, ''), true);
        toast('节点连通正常 · ' + ms + 'ms', 'ok', 1600);
      })
      .catch(function () {
        if ($('bentoPingBadge')) $('bentoPingBadge').textContent = '超时';
        toast('当前节点响应超时，将自动切换备用节点', 'warn');
      });
  }
  $('bentoPingHost').addEventListener('click', pingHost);
  $('statusCapsule').addEventListener('click', pingHost);

  function api(act, data, opts) {
    opts = opts || {};
    var body = new URLSearchParams();
    Object.keys(data || {}).forEach(function (k) {
      if (data[k] !== undefined && data[k] !== null) body.append(k, data[k]);
    });
    if (opts.auth) {
      body.append('uid', settings.uid || '');
      body.append('key', settings.key || '');
    }
    var tried = 0;
    function attempt() {
      var host = hosts()[tried];
      if (!host) return Promise.resolve({ code: -1, msg: '网络连接失败，请稍后重试' });
      return fetch(host + '/api.php?act=' + encodeURIComponent(act), {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      }).then(function (res) {
        return res.json().catch(function () { throw new Error('bad json'); });
      }).then(function (j) {
        if (j && typeof j.code !== 'undefined') {
          workingHost = host;
          updateHostUI(host.replace(/^https:\/\//, ''), true);
          return j;
        }
        throw new Error('bad payload');
      }).catch(function () {
        tried += 1;
        return attempt();
      });
    }
    return attempt();
  }

  /* ---------------- iOS 26 悬浮液态透镜底栏（速度果冻形变 + 方向过渡） ---------------- */
  var tabbar = $('tabbar');
  var tabLens = $('tabLens');
  var tabs = Array.prototype.slice.call(tabbar.querySelectorAll('.tab'));
  var activeTabIndex = 0;

  function tabMetrics() {
    var pad = 4;
    var innerW = tabbar.clientWidth - pad * 2;
    var segW = innerW / tabs.length;
    return { pad: pad, innerW: innerW, segW: segW };
  }

  function positionLens(index, offsetX, sx, sy, lightPct) {
    var m = tabMetrics();
    if (m.segW <= 0) return;
    tabLens.style.width = m.segW + 'px';
    var x = typeof offsetX === 'number' ? offsetX : index * m.segW;
    if (typeof lightPct === 'number') tabLens.style.setProperty('--lx', lightPct.toFixed(0) + '%');
    else tabLens.style.setProperty('--lx', '50%');
    var scaleStr = (sx && sy) ? ' scale(' + sx.toFixed(3) + ', ' + sy.toFixed(3) + ')' : '';
    tabLens.style.transform = 'translate3d(' + x.toFixed(1) + 'px, 0, 0)' + scaleStr;
  }

  function switchView(name, silent) {
    var idx = tabs.findIndex(function (t) { return t.dataset.view === name; });
    if (idx < 0) idx = 0;
    var dir = idx >= activeTabIndex ? 'enter-right' : 'enter-left';
    var changed = idx !== activeTabIndex;
    if (!silent && changed) haptic(false);
    activeTabIndex = idx;
    tabs.forEach(function (t, i) {
      t.classList.toggle('active', i === idx);
      t.classList.remove('hover-target');
    });
    positionLens(idx, null);
    ['lerun', 'progress', 'deal', 'settings'].forEach(function (v) {
      var sec = $('view-' + v);
      var show = v === name;
      sec.hidden = !show;
      sec.classList.remove('enter-right', 'enter-left');
      if (show) {
        if (changed) sec.classList.add(dir);
        $('navInlineTitle').textContent = sec.getAttribute('data-title') || '';
      }
    });
    if (name === 'lerun') checkSite(false);
    if (name === 'deal') refreshDeal();
    if (name === 'settings') fillSettings();
    window.scrollTo(0, 0);
    iosNav.classList.remove('scrolled');
    requestAnimationFrame(syncAllSliders);
  }

  var dragState = { active: false, pointerId: null, lastX: 0, lastIdx: 0, targetIdx: 0 };

  function updateDragAt(clientX) {
    var rect = tabbar.getBoundingClientRect();
    var m = tabMetrics();
    var vx = clientX - dragState.lastX;
    dragState.lastX = clientX;

    var rel = clientX - rect.left - m.pad - m.segW / 2;
    var maxOffset = m.innerW - m.segW;
    if (rel < 0) rel *= 0.24;
    else if (rel > maxOffset) rel = maxOffset + (rel - maxOffset) * 0.24;

    var idx = Math.max(0, Math.min(tabs.length - 1, Math.round((clientX - rect.left - m.pad) / m.segW - 0.5)));
    if (idx !== dragState.lastIdx) {
      dragState.lastIdx = idx;
      haptic(false);
    }
    dragState.targetIdx = idx;
    tabs.forEach(function (t, i) { t.classList.toggle('hover-target', i === idx); });

    // Liquid jelly stretch proportional to horizontal velocity
    var stretch = Math.min(Math.abs(vx) * 0.008, 0.085);
    var sx = 1.07 + stretch;
    var sy = 1.09 - stretch * 0.45;
    var lightPct = Math.max(15, Math.min(85, ((clientX - rect.left) / rect.width) * 100));
    positionLens(idx, rel, sx, sy, lightPct);
  }

  tabbar.addEventListener('pointerdown', function (e) {
    if (e.button && e.button !== 0) return;
    dragState.active = true;
    dragState.pointerId = e.pointerId;
    dragState.lastX = e.clientX;
    var rect = tabbar.getBoundingClientRect();
    var m = tabMetrics();
    dragState.targetIdx = Math.max(0, Math.min(tabs.length - 1, Math.floor((e.clientX - rect.left - m.pad) / m.segW)));
    dragState.lastIdx = activeTabIndex;
    tabbar.classList.add('dragging');
    try { tabbar.setPointerCapture(e.pointerId); } catch (err) {}
    updateDragAt(e.clientX);
  });
  tabbar.addEventListener('pointermove', function (e) {
    if (!dragState.active || e.pointerId !== dragState.pointerId) return;
    updateDragAt(e.clientX);
  });
  function finishDrag(e) {
    if (!dragState.active || (e.pointerId != null && e.pointerId !== dragState.pointerId)) return;
    dragState.active = false;
    tabbar.classList.remove('dragging');
    try { tabbar.releasePointerCapture(e.pointerId); } catch (err) {}
    var targetTab = tabs[dragState.targetIdx] || tabs[activeTabIndex];
    switchView(targetTab.dataset.view, true);
  }
  tabbar.addEventListener('pointerup', finishDrag);
  tabbar.addEventListener('pointercancel', finishDrag);
  tabbar.addEventListener('click', function (e) {
    var tab = e.target.closest && e.target.closest('.tab');
    if (!tab || tabbar.classList.contains('dragging')) return;
    switchView(tab.dataset.view);
  });

  function syncAllSliders() {
    if (!dragState.active) positionLens(activeTabIndex, null);
    syncSegmentedThumb($('dealSubTabs'));
    syncSegmentedThumb($('themeSegmented'));
    syncSegmentedThumb($('serviceSegmented'));
  }
  window.addEventListener('resize', syncAllSliders);
  if (typeof ResizeObserver !== 'undefined') {
    var ro = new ResizeObserver(syncAllSliders);
    ro.observe(tabbar);
    if ($('dealSubTabs')) ro.observe($('dealSubTabs'));
    if ($('themeSegmented')) ro.observe($('themeSegmented'));
    if ($('serviceSegmented')) ro.observe($('serviceSegmented'));
  }

  $('balanceChip').addEventListener('click', function () { switchView('deal'); });
  $('bentoGoDeal').addEventListener('click', function () { switchView('deal'); });

  /* ---------------- 接单页子标签（支持滑动 + 方向过渡） ---------------- */
  var activeSubIdx = 0;
  var subNames = ['order', 'jdtb', 'ops'];
  function switchSubView(subName) {
    var nextIdx = subNames.indexOf(subName);
    if (nextIdx < 0) nextIdx = 0;
    var dir = nextIdx >= activeSubIdx ? 'enter-right' : 'enter-left';
    var changed = nextIdx !== activeSubIdx;
    activeSubIdx = nextIdx;
    document.querySelectorAll('#dealSubTabs .seg-btn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-sub') === subName);
    });
    syncSegmentedThumb($('dealSubTabs'));
    subNames.forEach(function (s) {
      var el = $('sub-' + s);
      el.hidden = s !== subName;
      el.classList.remove('enter-right', 'enter-left');
      if (s === subName && changed) el.classList.add(dir);
    });
  }
  makeDraggableSegmented($('dealSubTabs'), function (btn) {
    switchSubView(btn.getAttribute('data-sub'));
  });

  /* ---------------- 查进度（仪表盘 + 环形进度环 + 批量复制） ---------------- */
  var lastOrders = [];
  var orderFilter = 'all';

  function renderAccounts() {
    var box = $('savedChips');
    var sec = $('savedSection');
    sec.hidden = !accounts.length;
    box.innerHTML = accounts.map(function (a, i) {
      return '<span class="tag" data-i="' + i + '">' + esc(a.user) + '<span class="x" data-del="' + i + '">✕</span></span>';
    }).join('');
  }
  $('savedChips').addEventListener('click', function (e) {
    var del = e.target.getAttribute && e.target.getAttribute('data-del');
    if (del != null) {
      haptic(false);
      accounts.splice(+del, 1);
      save(LS_ACCOUNTS, accounts);
      renderAccounts();
      return;
    }
    var tag = e.target.closest && e.target.closest('.tag');
    if (tag) {
      var a = accounts[+tag.getAttribute('data-i')];
      if (a) {
        haptic(false);
        $('qUser').value = a.user;
        $('qPass').value = a.pass;
        $('qUser').dispatchEvent(new Event('input'));
        query();
      }
    }
  });

  function statusBadge(status) {
    var s = String(status || '');
    if (/完成|成功|已交|已满/.test(s)) return 'ok';
    if (/暂停|停止|待/.test(s)) return 'warn';
    if (/失败|错误|异常|退/.test(s)) return 'bad';
    return '';
  }

  function parsePercent(processStr, statusStr) {
    var s = String(processStr || '');
    var m = s.match(/(\d+(?:\.\d+)?)\s*%/);
    if (m) return Math.max(0, Math.min(100, Math.round(parseFloat(m[1]))));
    var frac = s.match(/(\d+)\s*\/\s*(\d+)/);
    if (frac && +frac[2] > 0) return Math.max(0, Math.min(100, Math.round((+frac[1] / +frac[2]) * 100)));
    if (/完成|已满|成功/.test(String(statusStr || ''))) return 100;
    return null;
  }

  function ringSvg(pct, tone) {
    var r = 17, c = 2 * Math.PI * r;
    var offset = c * (1 - pct / 100);
    return '<div class="ring-box">' +
      '<svg class="ring-svg" viewBox="0 0 44 44">' +
        '<circle class="ring-track" cx="22" cy="22" r="' + r + '"/>' +
        '<circle class="ring-fill ' + tone + '" cx="22" cy="22" r="' + r + '" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + offset.toFixed(1) + '"/>' +
      '</svg>' +
      '<span class="ring-txt">' + pct + '%</span>' +
    '</div>';
  }

  function orderCard(o, idx) {
    var st = o.status || '';
    var tone = statusBadge(st);
    var pct = parsePercent(o.process, st);
    var copyPayload = [
      '课程：' + (o.kcname || o.name || '课程'),
      '状态：' + (st || '未知'),
      '进度：' + (o.process || '—'),
      '账号：' + (o.user || '') + (o.school ? ' (' + o.school + ')' : ''),
      o.remarks ? '备注：' + o.remarks : ''
    ].filter(Boolean).join('\n');

    return '<div class="item" style="--i:' + (idx || 0) + '">' +
      '<div class="item-head">' +
        '<div class="item-head-left">' +
          '<span class="item-title">' + esc(o.kcname || o.name || '课程') + '</span>' +
          '<div class="item-badges">' +
            '<span class="badge ' + tone + '">' + esc(st || '进行中') + '</span>' +
            (o.ptname ? '<span class="pill-tag">' + esc(o.ptname) + '</span>' : '') +
          '</div>' +
        '</div>' +
        (pct !== null ? ringSvg(pct, tone) : '') +
      '</div>' +
      (pct !== null ? '<div class="prog-wrap"><div class="prog-track"><div class="prog-fill ' + tone + '" style="width:' + pct + '%"></div></div></div>' : '') +
      '<div class="kv-grid">' +
        '<span class="kv-k">账号</span><span class="kv-v">' + esc(o.user || '-') + (o.school ? ' · ' + esc(o.school) : '') + '</span>' +
        '<span class="kv-k">下单</span><span class="kv-v">' + esc(o.addtime || '-') + '</span>' +
        '<span class="kv-k">详情</span><span class="kv-v">' + esc(o.process || '—') + '</span>' +
        (o.remarks ? '<span class="kv-k">备注</span><span class="kv-v">' + esc(o.remarks) + '</span>' : '') +
      '</div>' +
      '<div class="item-foot">' +
        '<button class="ios-btn small" data-copy="' + esc(copyPayload) + '" type="button">复制</button>' +
        (o.id != null ? '<button class="ios-btn small tonal" data-refresh="' + esc(o.id) + '" type="button">申请重刷</button>' : '') +
      '</div>' +
    '</div>';
  }

  function renderOrderResults() {
    if (!lastOrders.length) return;
    $('homeBento').hidden = true;
    var counts = { all: lastOrders.length, running: 0, ok: 0, issue: 0 };
    var pctSum = 0, pctCnt = 0;
    lastOrders.forEach(function (o) {
      var b = statusBadge(o.status);
      if (b === 'ok') counts.ok++;
      else if (b === 'warn' || b === 'bad') counts.issue++;
      else counts.running++;
      var p = parsePercent(o.process, o.status);
      if (p !== null) { pctSum += p; pctCnt++; }
    });
    var avgPct = pctCnt ? Math.round(pctSum / pctCnt) + '%' : '--';

    var filtered = lastOrders.filter(function (o) {
      if (orderFilter === 'all') return true;
      var b = statusBadge(o.status);
      if (orderFilter === 'ok') return b === 'ok';
      if (orderFilter === 'issue') return b === 'warn' || b === 'bad';
      return b === '';
    });

    var statsHtml = '<div class="stats-grid">' +
      '<div class="stat-tile"><div class="stat-num">' + counts.all + '</div><div class="stat-lbl">总课程</div></div>' +
      '<div class="stat-tile"><div class="stat-num ok">' + counts.ok + '</div><div class="stat-lbl">已完成</div></div>' +
      '<div class="stat-tile"><div class="stat-num tint">' + counts.running + '</div><div class="stat-lbl">进行中</div></div>' +
      '<div class="stat-tile"><div class="stat-num">' + avgPct + '</div><div class="stat-lbl">平均进度</div></div>' +
    '</div>';

    var filtersHtml = '<div class="filter-bar">' +
      '<button class="filter-pill' + (orderFilter === 'all' ? ' active' : '') + '" data-filter="all" type="button">全部 ' + counts.all + '</button>' +
      '<button class="filter-pill' + (orderFilter === 'running' ? ' active' : '') + '" data-filter="running" type="button">进行中 ' + counts.running + '</button>' +
      '<button class="filter-pill' + (orderFilter === 'ok' ? ' active' : '') + '" data-filter="ok" type="button">已完成 ' + counts.ok + '</button>' +
      '<button class="filter-pill' + (orderFilter === 'issue' ? ' active' : '') + '" data-filter="issue" type="button">暂停/异常 ' + counts.issue + '</button>' +
    '</div>';

    $('resultArea').innerHTML = '<div class="result-section">' +
      '<div class="sec-head-row" style="margin-top:0"><span class="sec-label">进度概览</span><button class="text-link" id="btnCopyAllOrders" type="button">复制全部报告</button></div>' +
      statsHtml + filtersHtml +
      '<div class="list">' + (filtered.length ? filtered.map(orderCard).join('') : '<div class="ios-card empty">当前筛选下暂无订单</div>') + '</div>' +
    '</div>';
  }

  function query() {
    if (busy.Query) return;
    var user = $('qUser').value.trim(), pass = $('qPass').value;
    if (!user || !pass) { toast('请填写网课账号和密码', 'warn'); return; }
    haptic(false);
    setBusy('Query', true);
    $('homeBento').hidden = true;
    $('resultArea').innerHTML = '<div class="result-section">' + skeletonHtml(3) + '</div>';
    api('chadan', { username: user, pass: pass }).then(function (j) {
      setBusy('Query', false);
      var arr = (j.code === 1 && Array.isArray(j.data)) ? j.data : [];
      lastOrders = arr;
      orderFilter = 'all';
      if (!arr.length) {
        $('resultArea').innerHTML = '<div class="result-section"><div class="ios-card empty">' + esc(j.msg || '未查询到该账号下的订单') + '</div></div>';
        return;
      }
      var exist = accounts.some(function (a) { return a.user === user && a.pass === pass; });
      if (!exist) { accounts.unshift({ user: user, pass: pass }); accounts = accounts.slice(0, 8); save(LS_ACCOUNTS, accounts); renderAccounts(); }
      toast('已同步 ' + arr.length + ' 门课程进度', 'ok', 1500);
      renderOrderResults();
    }).catch(function () {
      setBusy('Query', false);
      $('homeBento').hidden = false;
      $('resultArea').innerHTML = '';
      toast('网络错误，请稍后再试', 'bad');
    });
  }
  $('btnQuery').addEventListener('click', query);
  $('qPass').addEventListener('keydown', function (e) { if (e.key === 'Enter') query(); });

  $('resultArea').addEventListener('click', function (e) {
    if (e.target.id === 'btnCopyAllOrders') {
      var report = lastOrders.map(function (o, i) {
        return (i + 1) + '. ' + (o.kcname || o.name || '课程') + ' | ' + (o.status || '进行中') + ' | ' + (o.process || '—');
      }).join('\n');
      copyText(report, '已复制全部 ' + lastOrders.length + ' 条进度报告');
      return;
    }
    var fBtn = e.target.closest && e.target.closest('[data-filter]');
    if (fBtn) { haptic(false); orderFilter = fBtn.getAttribute('data-filter'); renderOrderResults(); return; }
    var copyBtn = e.target.closest && e.target.closest('[data-copy]');
    if (copyBtn) { copyText(copyBtn.getAttribute('data-copy')); return; }
    var refBtn = e.target.closest && e.target.closest('[data-refresh]');
    if (!refBtn) return;
    var id = refBtn.getAttribute('data-refresh');
    confirmBox('申请订单补刷', '确认向平台提交此课程的重刷申请？请勿短时间内重复提交。', function () {
      api('public_budan', { id: id, username: $('qUser').value.trim(), pass: $('qPass').value, confirmed: '1' }).then(function (j) {
        toast(j.msg || (j.code === 1 ? '已提交补刷申请' : '提交失败'), j.code === 1 ? 'ok' : 'warn');
      });
    });
  });

  $('jdtbResult').addEventListener('click', function (e) {
    var copyBtn = e.target.closest && e.target.closest('[data-copy]');
    if (copyBtn) copyText(copyBtn.getAttribute('data-copy'));
  });

  /* ---------------- iOS Alert 确认弹窗 ---------------- */
  var modalYes = null;
  function confirmBox(title, text, onYes) {
    haptic(true);
    $('modalTitle').textContent = title;
    $('modalText').textContent = text;
    $('modal').hidden = false;
    modalYes = onYes;
  }
  function closeModal() { $('modal').hidden = true; modalYes = null; }
  $('modalNo').addEventListener('click', closeModal);
  $('modalMask').addEventListener('click', closeModal);
  $('modalYes').addEventListener('click', function () {
    var fn = modalYes;
    closeModal();
    if (fn) fn();
  });

  /* ---------------- 接单工作台 ---------------- */
  function hasAuth() { return !!(settings.uid && settings.key); }
  function refreshDeal() {
    var authed = hasAuth();
    $('dealAuthCard').hidden = authed;
    $('dealBody').hidden = !authed;
    if ($('bentoDealStatus')) $('bentoDealStatus').textContent = authed ? ('UID ' + settings.uid + ' · 已就绪') : '点击配置 UID 与密钥';
    if ($('walletUidTag')) $('walletUidTag').textContent = authed ? ('UID ' + settings.uid) : '未配置';
    if (!currentProduct && !$('oPlatform').value && settings.platform) {
      $('oPlatform').value = settings.platform;
    }
    if (draft.school && $('oSchool') && $('oSchool').tagName === 'INPUT' && !$('oSchool').value) {
      $('oSchool').value = draft.school;
    }
    if (authed) fetchMoney();
    renderClasses();
    updateStepper();
  }
  $('btnGoSettings').addEventListener('click', function () { switchView('settings'); });

  function fetchMoney() {
    if (!hasAuth()) return;
    $('btnMoney').classList.add('spinning');
    api('getmoney', {}, { auth: true }).then(function (j) {
      $('btnMoney').classList.remove('spinning');
      if (j.code === 1) {
        var val = j.data != null ? j.data : (j.money != null ? j.money : '--');
        $('dealMoney').textContent = val;
        $('balanceChip').hidden = false;
        $('balanceChipVal').textContent = val;
      } else {
        $('dealMoney').textContent = '--';
        toast(j.msg || '余额查询失败', 'warn');
      }
    }).catch(function () { $('btnMoney').classList.remove('spinning'); });
  }
  $('btnMoney').addEventListener('click', function () { haptic(false); fetchMoney(); });

  /* 一键从历史账号或查进度页导入账号 */
  $('btnImportAccount').addEventListener('click', function () {
    var list = [];
    var qu = $('qUser').value.trim(), qp = $('qPass').value;
    if (qu && qp) list.push({ value: '__current__', label: qu + '（当前查进度账号）', sub: '直接带入账号与密码', user: qu, pass: qp });
    accounts.forEach(function (a, idx) {
      if (a.user === qu && a.pass === qp) return;
      list.push({ value: String(idx), label: a.user, sub: '已保存的历史网课账号', user: a.user, pass: a.pass });
    });
    if (!list.length) { toast('暂无可导入的历史账号', 'warn'); return; }
    openIosPicker('导入网课账号', list, '', function (opt) {
      $('oUser').value = opt.user;
      $('oPass').value = opt.pass;
      $('oUser').dispatchEvent(new Event('input'));
      toast('已导入账号 ' + opt.user, 'ok', 1400);
    });
  });

  /* 记忆上次输入的学校名 */
  document.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'oSchool' && e.target.tagName === 'INPUT') {
      draft.school = e.target.value.trim();
      save(LS_DRAFT, draft);
    }
  });

  /* ---------------- 商品选择 Sheet（含下拉关闭 + 最近常用商品） ---------------- */
  var classes = [];
  var currentProduct = null;
  var fenLists = {}, currentFen = null, searchTimer = null;

  function openSheet() {
    haptic(false);
    $('productSheet').hidden = false;
    syncSheetStage();
    renderRecentProducts();
    if (!classes.length && hasAuth() && !busy.Class) {
      fetchClasses();
    } else {
      renderClasses();
    }
  }
  function closeSheet() {
    $('productSheet').hidden = true;
    syncSheetStage();
  }
  $('btnOpenPicker').addEventListener('click', openSheet);
  $('ppHint').addEventListener('click', openSheet);
  $('productPick').addEventListener('click', openSheet);
  $('btnCloseSheet').addEventListener('click', closeSheet);
  $('sheetMask').addEventListener('click', closeSheet);
  attachPullToDismiss($('productSheetDrag'), $('productSheetPanel'), $('sheetMask'), closeSheet);

  function renderRecentProducts() {
    var box = $('recentProducts');
    if (!recentProducts.length) { box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = '<span class="recent-lbl">常用</span>' + recentProducts.map(function (p) {
      return '<button class="recent-chip" data-recent-cid="' + esc(p.cid) + '" type="button">' + esc(p.name || p.cid) + '</button>';
    }).join('');
  }
  $('recentProducts').addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-recent-cid]');
    if (!btn) return;
    var cid = btn.getAttribute('data-recent-cid');
    var c = classes.filter(function (x) { return String(x.cid) === String(cid); })[0] ||
            recentProducts.filter(function (x) { return String(x.cid) === String(cid); })[0];
    if (c) { haptic(false); pickProduct(c); closeSheet(); }
  });

  function stripHtml(x) { return String(x || '').replace(/<br\s*\/?>/gi, ' · ').replace(/<[^>]+>/g, ''); }
  function parseJson(v) { if (!v || v === '[]') return null; try { return JSON.parse(v); } catch (e) { return null; } }
  function tokensOf(q) { return q.toLowerCase().split(/\s+/).filter(Boolean); }
  function productText(c) {
    var cfg = parseJson(c.config);
    var labels = Array.isArray(cfg) ? cfg.map(function (f) { return f.label + ' ' + (f.option_items || []).map(function (o) { return o.label; }).join(' '); }).join(' ') : '';
    return [c.name, c.fenleiname, c.content, c.content2, c.remarks, c.cid, labels].join(' ').toLowerCase();
  }
  function searchProducts(q) {
    var toks = tokensOf(q);
    if (!toks.length) return null;
    return classes.filter(function (c) { var t = productText(c); return toks.every(function (k) { return t.indexOf(k) !== -1; }); });
  }
  function highlight(text, q) {
    var html = esc(text);
    tokensOf(q).forEach(function (k) {
      if (!k) return;
      var re = new RegExp('(' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi');
      html = html.replace(re, '<mark>$1</mark>');
    });
    return html;
  }
  function productItem(c, q, idx) {
    var isPicked = currentProduct && String(currentProduct.cid) === String(c.cid);
    var name = q ? highlight(c.name || c.cid, q) : esc(c.name || c.cid);
    var sub = stripHtml(c.content || '');
    if (q && sub) sub = highlight(sub.slice(0, 90), q);
    return '<div class="item' + (isPicked ? ' picked' : '') + '" style="--i:' + Math.min(idx || 0, 8) + '">' +
      '<div class="item-head"><span class="item-title">' + name + '</span>' +
      '<span class="badge">¥' + esc(c.price != null ? c.price : '?') + '</span></div>' +
      '<div class="kv">' + (q ? '分类：<b>' + esc(c.fenleiname || '未分类') + '</b> · ' : '') + 'ID <b>' + esc(c.cid) + '</b>' +
      (sub ? '<br>' + sub : '') + '</div>' +
      '<div class="item-foot"><button class="ios-btn small ' + (isPicked ? 'primary' : 'tonal') + '" data-use="' + esc(c.cid) + '" type="button">' + (isPicked ? '当前已选' : '选择商品') + '</button></div></div>';
  }

  function renderClasses() {
    var q = $('searchBox').value.trim();
    var box = $('classList');
    $('searchClear').hidden = !q;
    if (q) {
      var res = searchProducts(q) || [];
      $('classChips').innerHTML = '';
      var limit = 80;
      box.innerHTML = (res.length ? res.slice(0, limit).map(function (c, i) { return productItem(c, q, i); }).join('') : '<div class="empty">没有匹配「' + esc(q) + '」的商品</div>') +
        (res.length > limit ? '<div class="empty">共 ' + res.length + ' 条，仅显示前 ' + limit + ' 条</div>' : '');
      return;
    }
    if (!classes.length) {
      box.innerHTML = '<div class="empty">尚未拉取商品，点击右上角「刷新列表」获取</div>';
      $('classChips').innerHTML = '';
      return;
    }
    fenLists = {};
    classes.forEach(function (c) { var f = c.fenleiname || '未分类'; (fenLists[f] = fenLists[f] || []).push(c); });
    if (!fenLists[currentFen]) currentFen = Object.keys(fenLists)[0];
    $('classChips').innerHTML = Object.keys(fenLists).map(function (f) {
      return '<button class="cat-pill' + (f === currentFen ? ' active' : '') + '" data-fen="' + esc(f) + '" type="button">' + esc(f) + ' (' + fenLists[f].length + ')</button>';
    }).join('');
    showFen(currentFen);
  }
  function showFen(fen) {
    currentFen = fen;
    document.querySelectorAll('#classChips .cat-pill').forEach(function (el) {
      el.classList.toggle('active', el.getAttribute('data-fen') === fen);
    });
    var list = fenLists[fen] || [];
    $('classList').innerHTML = list.slice(0, 200).map(function (c, i) { return productItem(c, '', i); }).join('') +
      (list.length > 200 ? '<div class="empty">共 ' + list.length + ' 条，仅显示前 200 条，请用搜索缩小范围</div>' : '');
  }
  $('searchBox').addEventListener('input', function () { clearTimeout(searchTimer); searchTimer = setTimeout(renderClasses, 140); });
  $('searchClear').addEventListener('click', function () { $('searchBox').value = ''; renderClasses(); });
  $('classChips').addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-fen]');
    if (btn) { haptic(false); showFen(btn.getAttribute('data-fen')); }
  });
  $('classList').addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-use]');
    if (!btn) return;
    var cid = btn.getAttribute('data-use');
    var c = classes.filter(function (x) { return String(x.cid) === String(cid); })[0];
    if (c) { haptic(false); pickProduct(c); closeSheet(); }
  });

  function fetchClasses() {
    if (!hasAuth()) { toast('请先在设置里填写 UID 和密钥', 'warn'); return; }
    setBusy('Class', true);
    $('classList').innerHTML = skeletonHtml(4);
    api('getclass', {}, { auth: true }).then(function (j) {
      setBusy('Class', false);
      if (j.code === 1 && Array.isArray(j.data)) {
        classes = j.data;
        $('classCount').textContent = '(' + classes.length + ')';
        renderClasses();
      } else {
        $('classList').innerHTML = '<div class="empty">' + esc(j.msg || '拉取失败') + '</div>';
        toast(j.msg || '拉取失败', 'warn');
      }
    }).catch(function () {
      setBusy('Class', false);
      $('classList').innerHTML = '<div class="empty">网络错误，请稍后重试</div>';
    });
  }
  $('btnClass').addEventListener('click', fetchClasses);

  /* ---------------- 步骤与动态字段 ---------------- */
  var courses = [], selected = {}, manualMode = false, platformAuto = '';

  function updateStepper() {
    var list = selectedCourses();
    var s1 = !!currentProduct;
    var s2 = list.length > 0;
    var nodes = document.querySelectorAll('#orderStepper .step-node');
    if (nodes.length < 3) return;
    nodes[0].className = 'step-node ' + (s1 ? 'done' : 'active');
    nodes[1].className = 'step-node ' + (s2 ? 'done' : (s1 ? 'active' : ''));
    nodes[2].className = 'step-node ' + (s1 && s2 ? 'active' : '');
  }

  function resolveProductPlatform(c) {
    if (!c) return '';
    if (c.cid != null && String(c.cid).trim() !== '') return String(c.cid).trim();
    if (c.platform != null && String(c.platform).trim() !== '') return String(c.platform).trim();
    if (c.noun != null && String(c.noun).trim() !== '') return String(c.noun).trim();
    if (c.fenlei != null && String(c.fenlei).trim() !== '') return String(c.fenlei).trim();
    return '';
  }

  function pickProduct(c) {
    var prevCid = currentProduct ? String(currentProduct.cid) : '';
    var nextCid = String(c.cid != null ? c.cid : '');
    var changedProduct = prevCid !== nextCid;
    currentProduct = c;

    // 切换商品时清空上一个商品的查课列表、勾选状态与交单结果，防止跨平台串课
    if (changedProduct) {
      courses = [];
      selected = {};
      $('courseList').innerHTML = '';
      $('addResult').innerHTML = '';
    }

    // Save to recent products (max 5)
    recentProducts = [c].concat(recentProducts.filter(function (p) { return String(p.cid) !== nextCid; })).slice(0, 5);
    save(LS_RECENT_PRODUCTS, recentProducts);
    renderRecentProducts();

    $('productPick').hidden = false;
    $('ppHint').hidden = true;
    $('btnOpenPicker').textContent = '更换商品 ›';
    $('ppName').textContent = c.name || c.cid;
    $('ppPrice').textContent = '¥' + (c.price != null ? c.price : '?');
    $('ppFen').textContent = c.fenleiname || '未分类';
    $('ppCid').textContent = '接口 ID ' + resolveProductPlatform(c);
    $('ppContent').textContent = stripHtml(c.content || c.remarks || '');
    renderExtraFields(c);

    // 强制绑定当前所选商品的专属查课/交单接口 ID (c.cid)，不再沿用旧商品或分类 ID
    var pid = resolveProductPlatform(c);
    $('oPlatform').value = pid;
    if ($('jPlatform') && (!$('jPlatform').value.trim() || $('jPlatform').value.trim() === String(platformAuto))) {
      $('jPlatform').value = pid;
    }
    platformAuto = pid;

    var shortName = String(c.name || pid);
    if (shortName.length > 14) shortName = shortName.slice(0, 14) + '…';
    if ($('btnGet') && !busy.Get) {
      $('btnGet').textContent = '查询「' + shortName + '」课程';
    }
    if ($('platformBindHint')) {
      $('platformBindHint').textContent = '当前已绑定商品「' + (c.name || pid) + '」专属查课接口（platform = ' + pid + '）。';
    }

    updateSummary();
    toast('已绑定：' + (c.name || pid) + ' (ID ' + pid + ')', 'ok', 1600);
  }

  function renderExtraFields(c) {
    var box = $('extraFields');
    box.innerHTML = '';
    var schools = parseJson(c.school);
    var schoolIcon = '<span class="sq-icon bg-orange"><svg viewBox="0 0 24 24"><path d="M12 3L2 8l10 5 10-5-10-5z"/><path d="M6 10.5v5.5c0 1.8 2.7 3.2 6 3.2s6-1.4 6-3.2v-5.5"/></svg></span><span class="row-label">学校名称</span>';
    if (Array.isArray(schools) && schools.length) {
      var first = schools[0];
      $('schoolField').className = 'ios-row clickable';
      $('schoolField').innerHTML = schoolIcon +
        '<span class="row-value" id="oSchoolLabel">' + esc(first.label) + '</span>' +
        '<input type="hidden" id="oSchool" value="' + esc(first.value) + '">' +
        '<svg class="chevron-ud" viewBox="0 0 24 24"><path d="M8 9l4-4 4 4M8 15l4 4 4-4"/></svg>';
      $('schoolField').onclick = function () {
        openIosPicker('选择学校', schools, $('oSchool').value, function (opt) {
          $('oSchool').value = opt.value;
          $('oSchoolLabel').textContent = opt.label;
        });
      };
    } else {
      $('schoolField').className = 'ios-row';
      $('schoolField').onclick = null;
      $('schoolField').innerHTML = schoolIcon + '<input id="oSchool" type="text" autocomplete="off" placeholder="留空默认「自动识别」" value="' + esc(draft.school || '') + '">';
    }

    var cfg = parseJson(c.config);
    if (!Array.isArray(cfg)) return;
    cfg.forEach(function (f) {
      if (f.type === 'select' && f.option_items) {
        var wrap = document.createElement('div');
        wrap.className = 'extra-group';
        wrap.innerHTML = '<div class="opt-label">' + esc(f.label || '') + (f.required ? ' *' : '') + '</div><div class="opt-chips" data-value="' + esc(f.value || 'remark') + '"></div>';
        var chips = wrap.querySelector('.opt-chips');
        f.option_items.forEach(function (o) {
          var b = document.createElement('span');
          b.className = 'opt-chip';
          b.textContent = o.label;
          b.setAttribute('data-flag', o.flag_id);
          b.addEventListener('click', function () { haptic(false); b.classList.toggle('on'); });
          chips.appendChild(b);
        });
        box.appendChild(wrap);
        return;
      }
      if (f.type === 'input-pair') {
        box.insertAdjacentHTML('beforeend', '<div class="extra-group"><div class="opt-label">' + esc(f.label) + '</div><input class="extra extra-input" data-key="' + esc(f.value) + '" type="text" placeholder="如 1-4"></div>');
        return;
      }
      var num = f.type === 'input-number' || f.type === 'slider';
      var attrs = num ? 'type="number" inputmode="numeric"' + (f.min != null ? ' min="' + esc(f.min) + '"' : '') + (f.max != null ? ' max="' + esc(f.max) + '"' : '') : 'type="text"';
      var def = f.defaultValue != null ? f.defaultValue : (f.type === 'slider' && f.min != null ? f.min : '');
      var range = num && f.min != null ? ' <small class="muted">(' + esc(f.min) + '-' + (f.max != null ? esc(f.max) : '∞') + ')</small>' : '';
      box.insertAdjacentHTML('beforeend', '<div class="extra-group"><div class="opt-label">' + esc(f.label) + (f.required ? ' *' : '') + range + '</div><input class="extra extra-input" data-key="' + esc(f.value) + '" ' + attrs + ' value="' + esc(def) + '"></div>');
    });
  }
  function collectExtra() {
    var out = {};
    document.querySelectorAll('#extraFields input.extra').forEach(function (i) { if (i.value !== '') out[i.getAttribute('data-key')] = i.value; });
    document.querySelectorAll('#extraFields .opt-chips').forEach(function (g) {
      var on = g.querySelectorAll('.opt-chip.on');
      if (on.length) out[g.getAttribute('data-value')] = Array.prototype.map.call(on, function (b) { return b.getAttribute('data-flag'); }).join(',');
    });
    return out;
  }

  /* ---------------- 第 2 步：查课（兼容多平台/嵌套/对象/字符串返回结构） ---------------- */
  function isApiSuccess(j) {
    if (!j || typeof j !== 'object') return false;
    if (j.code == 1 || j.code === true || j.code === 200) return true;
    if (j.code === 0 && /成功|ok|success/i.test(String(j.msg || j.message || ''))) return true;
    return false;
  }

  function tryParseJson(v) {
    if (typeof v !== 'string') return v;
    var s = v.trim();
    if (!s || (s[0] !== '[' && s[0] !== '{')) return v;
    try { return JSON.parse(s); } catch (e) { return v; }
  }

  function looksLikeCourseObj(o) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return false;
    var keys = ['name', 'kcname', 'courseName', 'course_name', 'title', 'bookname', 'book_name', 'classname', 'label', 'id', 'kcid', 'courseId', 'course_id', 'bookid', 'book_id', 'cid'];
    return keys.some(function (k) { return o[k] !== undefined && o[k] !== null && o[k] !== ''; });
  }

  function normalizeCourse(item, idx) {
    if (typeof item === 'string' || typeof item === 'number') {
      var s = String(item);
      return { name: s, id: s };
    }
    if (!item || typeof item !== 'object') return null;
    var name = item.name || item.kcname || item.courseName || item.course_name || item.title || item.bookname || item.book_name || item.classname || item.label || '';
    var id = item.id != null ? item.id
      : (item.kcid != null ? item.kcid
      : (item.courseId != null ? item.courseId
      : (item.course_id != null ? item.course_id
      : (item.bookid != null ? item.bookid
      : (item.book_id != null ? item.book_id
      : (item.cid != null ? item.cid
      : (item.value != null ? item.value : '')))))));
    var extraInfo = item.progress || item.process || item.state || item.status || item.teacher || '';
    return Object.assign({}, item, {
      name: String(name || id || ('课程 ' + (idx + 1))),
      id: id !== '' ? String(id) : String(name || (idx + 1)),
      _meta: extraInfo ? String(extraInfo) : ''
    });
  }

  function unwrapCourseArray(node, depth) {
    if (node == null || depth > 5) return [];
    node = tryParseJson(node);
    if (Array.isArray(node)) {
      if (!node.length) return [];
      // If array contains nested wrapper object(s) rather than courses, keep diving only if needed
      return node;
    }
    if (typeof node !== 'object') return [];
    var containerKeys = ['data', 'list', 'courses', 'courseList', 'course_list', 'rows', 'items', 'books', 'bookList', 'book_list', 'kc', 'kclist', 'result', 'records', 'dataList'];
    for (var i = 0; i < containerKeys.length; i++) {
      var k = containerKeys[i];
      if (node[k] != null) {
        var found = unwrapCourseArray(node[k], depth + 1);
        if (found.length) return found;
      }
    }
    // Check any other property that holds a non-empty array of objects/strings
    var objKeys = Object.keys(node);
    for (var j = 0; j < objKeys.length; j++) {
      var val = tryParseJson(node[objKeys[j]]);
      if (Array.isArray(val) && val.length) return val;
    }
    // Check PHP associative map: { "0": { ... }, "1": { ... } }
    if (objKeys.length) {
      var vals = objKeys.map(function (k) { return node[k]; });
      if (vals.every(function (v) { return looksLikeCourseObj(v); })) return vals;
    }
    // Single course object
    if (looksLikeCourseObj(node)) return [node];
    return [];
  }

  function extractCourseList(j) {
    if (!j || typeof j !== 'object') return [];
    var raw = unwrapCourseArray(j, 0);
    return raw.map(normalizeCourse).filter(Boolean);
  }

  function renderCourses() {
    var n = courses.length;
    var selCount = Object.keys(selected).length;
    $('courseList').innerHTML = '<div class="course-toolbar"><span>查到 ' + n + ' 门课程 · 已选 <b>' + selCount + '</b> 门</span><button class="text-link" id="selAll" type="button" style="padding:0">' +
      (selCount === n ? '取消全选' : '全选') + '</button></div>' +
      courses.map(function (c, i) {
        return '<div class="item course' + (selected[i] ? ' on' : '') + '" data-i="' + i + '" style="--i:' + Math.min(i, 8) + '"><div class="item-head">' +
          '<div class="course-row-left"><span class="checkbox' + (selected[i] ? ' on' : '') + '"></span>' +
          '<div class="item-head-left"><span class="item-title">' + esc(c.name || c.kcname || ('课程 ' + (c.id || c.kcid || ''))) + '</span>' +
          (c._meta ? '<div class="row-sub" style="margin-top:2px">' + esc(c._meta) + '</div>' : '') + '</div></div>' +
          '<span class="badge">ID ' + esc(c.id != null ? c.id : (c.kcid != null ? c.kcid : '-')) + '</span></div></div>';
      }).join('');
    updateSummary();
  }
  $('courseList').addEventListener('click', function (e) {
    if (e.target.id === 'selAll') {
      haptic(false);
      var all = Object.keys(selected).length === courses.length;
      selected = {};
      if (!all) courses.forEach(function (_, i) { selected[i] = true; });
      renderCourses();
      return;
    }
    var row = e.target.closest && e.target.closest('.item.course');
    if (!row) return;
    haptic(false);
    var i = +row.getAttribute('data-i');
    if (selected[i]) delete selected[i]; else selected[i] = true;
    renderCourses();
  });

  $('btnGet').addEventListener('click', function () {
    if (busy.Get) return;
    if (!currentProduct) { toast('请先在第一步选择要查课的商品', 'warn'); openSheet(); return; }
    var pid = $('oPlatform').value.trim() || resolveProductPlatform(currentProduct);
    var schoolVal = ($('oSchool') && $('oSchool').value.trim()) || '自动识别';
    var d = {
      user: $('oUser').value.trim(), pass: $('oPass').value,
      platform: pid,
      school: schoolVal,
    };
    if (!d.user || !d.pass) { toast('请填写网课账号和密码', 'warn'); return; }
    if (!d.platform) { toast('缺少所选商品的接口 ID，请重新选择商品', 'warn'); return; }
    haptic(false);
    setBusy('Get', true);
    $('courseList').innerHTML = skeletonHtml(3);
    api('get', d, { auth: true }).then(function (j) {
      setBusy('Get', false);
      courses = (isApiSuccess(j) || Array.isArray(j.data)) ? extractCourseList(j) : [];
      selected = {};
      if (!courses.length) {
        var rawPreview = '';
        try { rawPreview = JSON.stringify(j).slice(0, 500); } catch (e) {}
        var tipMsg = isApiSuccess(j)
          ? '接口返回「' + (j.msg || '查询成功') + '」，但未解析到课程条目，请核对账号/学校或手动填课'
          : (j.msg || '未查询到课程，可点击右上角「手动填课」');
        $('courseList').innerHTML = '<div class="ios-card empty">' + esc(tipMsg) +
          (rawPreview ? '<details style="margin-top:10px;text-align:left;font-size:11px;opacity:.75"><summary style="cursor:pointer;text-align:center">查看接口原始返回</summary><pre style="white-space:pre-wrap;word-break:break-all;margin:8px 0 0">' + esc(rawPreview) + '</pre></details>' : '') +
          '</div>';
        updateSummary();
        return;
      }
      toast('查到「' + (currentProduct.name || pid) + '」共 ' + courses.length + ' 门课程', 'ok', 1600);
      renderCourses();
    }).catch(function () { setBusy('Get', false); toast('网络错误，请稍后再试', 'bad'); });
  });

  $('btnManual').addEventListener('click', function () {
    haptic(false);
    manualMode = !manualMode;
    $('manualBox').hidden = !manualMode;
    $('btnManual').textContent = manualMode ? '收起手动' : '手动填课';
    updateSummary();
  });

  /* ---------------- 第 3 步：交单（交单后一键复制单号 / 一键跳转管理） ---------------- */
  function selectedCourses() {
    if (manualMode) {
      var n = $('oKcname').value.trim(), id = $('oKcid').value.trim();
      return (n || id) ? [{ name: n || id, id: id || n }] : [];
    }
    return Object.keys(selected).map(function (i) { return courses[+i]; }).filter(Boolean);
  }
  function updateSummary() {
    var list = selectedCourses();
    var price = currentProduct && currentProduct.price != null ? parseFloat(currentProduct.price) || 0 : null;
    var html = '所选商品：<b>' + esc(currentProduct ? (currentProduct.name || currentProduct.cid) : '尚未选择') + '</b><br>';
    if (price != null) html += '课程单价：<b>¥' + esc(currentProduct.price) + '</b><br>';
    html += '待交课程：<b>' + list.length + '</b> 门' + (price != null ? ' · 预计扣费 <b class="summary-total">¥' + (price * list.length).toFixed(4) + '</b>' : '');
    $('orderSummary').innerHTML = html;
    $('btnAdd').disabled = !list.length || !currentProduct;
    updateStepper();
  }
  $('manualBox').addEventListener('input', updateSummary);

  $('btnAdd').addEventListener('click', function () {
    if (busy.Add) return;
    var list = selectedCourses();
    if (!currentProduct) { toast('请先选择商品', 'warn'); return; }
    if (!list.length) { toast('请先选择或手动填写课程', 'warn'); return; }
    var pid = $('oPlatform').value.trim() || resolveProductPlatform(currentProduct);
    var base = {
      user: $('oUser').value.trim(), pass: $('oPass').value,
      school: ($('oSchool') && $('oSchool').value.trim()) || '自动识别',
      platform: pid,
    };
    if (!base.user || !base.pass) { toast('请填写网课账号和密码', 'warn'); return; }
    if (!base.platform) { toast('缺少商品接口 ID，请重新选择商品', 'warn'); return; }
    var extra = collectExtra();
    var price = currentProduct.price != null ? parseFloat(currentProduct.price) || 0 : 0;
    confirmBox('确认提交交单', '商品：' + (currentProduct.name || pid) + ' (ID ' + pid + ')\n共 ' + list.length + ' 门课程' + (price ? '，预计扣费 ¥' + (price * list.length).toFixed(4) : '') +
      '\n账号：' + base.user + '\n确认立即交单？', function () { submitOrders(list, base, extra); });
  });

  function submitOrders(list, base, extra) {
    setBusy('Add', true);
    var results = [];
    var i = 0;
    function next() {
      if (i >= list.length) {
        setBusy('Add', false);
        var ok = results.filter(function (r) { return r.ok; }).length;
        toast('交单完成：成功 ' + ok + ' / ' + results.length, ok === results.length ? 'ok' : 'warn');
        fetchMoney();
        return;
      }
      var c = list[i++];
      var d = Object.assign({}, base, extra, { kcname: c.name || '', kcid: c.id != null ? c.id : (c.kcid || '') });
      $('addResult').insertAdjacentHTML('beforeend',
        '<div class="item" id="addRow' + i + '"><div class="kv"><span class="spin"></span>' + esc(c.name || c.id) + ' 提交中…</div></div>');
      api('add', d, { auth: true }).then(function (j) {
        var ok = j.code === 1;
        var yid = ok ? (j.data && j.data.id != null ? j.data.id : (j.id != null ? j.id : '')) : '';
        results.push({ ok: ok });
        $('addRow' + i).innerHTML = '<div class="kv"><span class="' + (ok ? 'add-ok' : 'add-bad') + '">' + (ok ? '✔' : '✘') + '</span> ' +
          esc(c.name || c.id) + (yid !== '' ? ' · 单号 <b>' + esc(yid) + '</b>' : '') +
          '<br><span class="muted">' + esc(j.msg || (ok ? '提交成功' : '提交失败')) + '</span></div>' +
          (yid !== '' ? '<div class="item-foot"><button class="ios-btn small" data-copy-yid="' + esc(yid) + '" type="button">复制单号</button><button class="ios-btn small tonal" data-manage-yid="' + esc(yid) + '" type="button">去管理</button></div>' : '');
        next();
      }).catch(function () {
        results.push({ ok: false });
        $('addRow' + i).innerHTML = '<div class="kv"><span class="add-bad">✘</span> ' + esc(c.name || c.id) + '<br><span class="muted">网络错误</span></div>';
        next();
      });
    }
    $('addResult').innerHTML = '';
    next();
  }

  $('addResult').addEventListener('click', function (e) {
    var cp = e.target.closest && e.target.closest('[data-copy-yid]');
    if (cp) { copyText(cp.getAttribute('data-copy-yid'), '已复制订单号'); return; }
    var mg = e.target.closest && e.target.closest('[data-manage-yid]');
    if (mg) {
      var yid = mg.getAttribute('data-manage-yid');
      $('mYid').value = yid;
      $('mYid').dispatchEvent(new Event('input'));
      switchSubView('ops');
      toast('已自动填入订单号 #' + yid, 'info', 1400);
    }
  });

  /* ---------------- 子视图 2：查单进度 ---------------- */
  $('btnJdtb').addEventListener('click', function () {
    if (busy.Jdtb) return;
    var jPlat = ($('jPlatform') && $('jPlatform').value.trim()) || resolveProductPlatform(currentProduct) || settings.platform || '';
    var d = {
      pass: $('jPass').value, username: $('jUser').value.trim(),
      kcid: $('jKcid').value.trim(), kcname: $('jKcname').value.trim(), noun: jPlat,
    };
    if (!d.username || !d.kcid) { toast('请填写网课账号和课程 ID', 'warn'); return; }
    haptic(false);
    setBusy('Jdtb', true);
    $('jdtbResult').innerHTML = skeletonHtml(1);
    api('jdtb', d, { auth: true }).then(function (j) {
      setBusy('Jdtb', false);
      if (j.code === 1) {
        var o = j.data && !Array.isArray(j.data) ? j.data : (j.data && j.data[0]) || j;
        $('jdtbResult').innerHTML = orderCard({
          kcname: o.kcname || d.kcname, status: o.status, process: o.process,
          remarks: o.remarks, id: o.id || d.kcid, addtime: o.addtime || '-', user: d.username, school: o.school,
        }, 0);
      } else $('jdtbResult').innerHTML = '<div class="ios-card empty">' + esc(j.msg || '查询失败') + '</div>';
    });
  });

  /* ---------------- 子视图 3：订单操作 ---------------- */
  document.querySelectorAll('[data-op]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var op = btn.getAttribute('data-op');
      var yid = $('mYid').value.trim();
      if (!yid) { toast('请先输入订单号 yid', 'warn'); return; }
      if (op === 'zt') {
        confirmBox('暂停订单', '确认暂停订单 #' + yid + ' 吗？', function () {
          api('zt', { id: yid }, { auth: true }).then(function (j) { toast(j.msg || (j.code === 1 ? '订单已暂停' : '操作失败'), j.code === 1 ? 'ok' : 'warn'); });
        });
      } else if (op === 'tj') {
        if (!$('mExam').value.trim()) { toast('请填写 exam_id', 'warn'); return; }
        haptic(false);
        api('tj', { school: ($('oSchool') && $('oSchool').value.trim()) || '', user: $('oUser').value.trim(), password: $('oPass').value, exam_id: $('mExam').value.trim(), yid: yid }, { auth: true })
          .then(function (j) { toast(j.msg || (j.code === 1 ? '提卷成功' : '操作失败'), j.code === 1 ? 'ok' : 'warn'); });
      } else if (op === 'xgmm') {
        var np = $('mNewpass').value;
        if (!np) { toast('请填写新的网课密码', 'warn'); return; }
        confirmBox('修改订单密码', '确认将订单 #' + yid + ' 的密码更新为「' + np + '」？', function () {
          api('xgmm', { id: yid, newpass: np }, { auth: true }).then(function (j) { toast(j.msg || (j.code === 1 ? '密码修改成功' : '操作失败'), j.code === 1 ? 'ok' : 'warn'); });
        });
      }
    });
  });

  /* ---------------- 设置 ---------------- */
  function fillSettings() {
    $('sUid').value = settings.uid || '';
    $('sKey').value = settings.key || '';
    $('sPlatform').value = settings.platform || '';
    $('sSiteUser').value = settings.siteUser || '';
    $('sSitePass').value = settings.sitePass || '';
    $('sSiteAuto').checked = settings.siteAuto !== false;
    setHostField(settings.host || DEFAULT_HOSTS[0]);
    applyTheme(themePref);
  }
  function saveAllSettings() {
    settings = {
      uid: $('sUid').value.trim(), key: $('sKey').value.trim(),
      platform: $('sPlatform').value.trim(), host: $('sHost').value,
      siteUser: $('sSiteUser').value.trim(), sitePass: $('sSitePass').value,
      siteAuto: !!$('sSiteAuto').checked,
    };
    save(LS_SETTINGS, settings);
    workingHost = settings.host || '';
    applySiteAccountToNative();
    if (settings.siteAuto) checkSite(false);
    else setSiteUI('warn', '已关闭自动登录，可手动登录站点');
  }
  $('btnSave').addEventListener('click', function () {
    haptic(false);
    saveAllSettings();
    toast('设置已保存', 'ok', 1500);
    refreshDeal();
  });
  $('sSiteAuto').addEventListener('change', function () {
    settings.siteAuto = !!$('sSiteAuto').checked;
    save(LS_SETTINGS, settings);
    applySiteAccountToNative();
    if (settings.siteAuto) checkSite(false);
  });
  ['sSiteUser', 'sSitePass', 'sUid', 'sKey', 'sPlatform'].forEach(function (id) {
    var el = $(id);
    if (!el) return;
    el.addEventListener('change', function () {
      settings.siteUser = $('sSiteUser').value.trim();
      settings.sitePass = $('sSitePass').value;
      settings.uid = $('sUid').value.trim();
      settings.key = $('sKey').value.trim();
      settings.platform = $('sPlatform').value.trim();
      save(LS_SETTINGS, settings);
      applySiteAccountToNative();
      toast('已自动保存', 'ok', 900);
    });
  });
  $('btnSiteLoginSettings').addEventListener('click', function () {
    settings.siteUser = $('sSiteUser').value.trim();
    settings.sitePass = $('sSitePass').value;
    settings.siteAuto = !!$('sSiteAuto').checked;
    save(LS_SETTINGS, settings);
    applySiteAccountToNative();
    loginSite(true);
  });
  $('btnSiteCheck').addEventListener('click', function () {
    settings.siteUser = $('sSiteUser').value.trim();
    settings.sitePass = $('sSitePass').value;
    applySiteAccountToNative();
    checkSite(true);
  });
  $('btnTest').addEventListener('click', function () {
    haptic(false);
    settings = Object.assign({}, settings, {
      uid: $('sUid').value.trim(), key: $('sKey').value.trim(),
      platform: $('sPlatform').value.trim(), host: $('sHost').value,
    });
    save(LS_SETTINGS, settings);
    workingHost = settings.host || '';
    api('getmoney', {}, { auth: true }).then(function (j) {
      toast((j.code === 1 ? '连接正常 · 余额 ¥' : (j.msg || '连接失败')) + (j.code === 1 ? (j.data != null ? j.data : '') : ''), j.code === 1 ? 'ok' : 'bad');
      if (j.code === 1) { updateHostUI((workingHost || hosts()[0]).replace(/^https:\/\//, ''), true); }
    });
  });
  $('btnClear').addEventListener('click', function () {
    confirmBox('清除本地记录', '将清空本机保存的历史账号、常用商品与对接凭证（不影响云端订单），确认清除？', function () {
      accounts = []; save(LS_ACCOUNTS, accounts); renderAccounts();
      recentProducts = []; save(LS_RECENT_PRODUCTS, recentProducts);
      draft = { school: '' }; save(LS_DRAFT, draft);
      settings = { uid: '', key: '', platform: '', host: '', siteUser: '', sitePass: '', siteAuto: true };
      save(LS_SETTINGS, settings);
      applySiteAccountToNative();
      fillSettings();
      $('balanceChip').hidden = true;
      updateHostUI('查进度就绪', false);
      refreshDeal();
      toast('本地记录已清空', 'ok');
    });
  });

  /* ---------------- 初始化 ---------------- */
  bindClearButtons();
  renderAccounts();
  setHostField(settings.host || DEFAULT_HOSTS[0]);
  positionLens(0, null);
  initServiceWorkspace();
  checkSite(false);
  document.addEventListener('visibilitychange', function () {
    document.body.classList.toggle('app-hidden', document.hidden);
    if (!document.hidden && !$('view-lerun').hidden) checkSite(false);
  });
  if (hasAuth()) {
    updateHostUI((workingHost || hosts()[0]).replace(/^https:\/\//, ''), true);
    refreshDeal();
  } else {
    updateHostUI('查进度就绪', false);
    if ($('bentoHostName')) $('bentoHostName').textContent = hosts()[0].replace(/^https:\/\//, '');
  }
})();
