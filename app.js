/* ==========================================================================
   Doday — a simple daily to-do app. Vanilla JS, no dependencies.
   Data lives in localStorage on this device.
   ========================================================================== */
(() => {
  'use strict';

  /* ============================== Helpers ============================== */

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const trunc = (s, n = 40) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const mobileMQ = matchMedia('(max-width: 859px)');
  const darkMQ = matchMedia('(prefers-color-scheme: dark)');
  const isMobile = () => mobileMQ.matches;
  const isTyping = (el) => !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
  const haptic = (ms = 10) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* not supported */ } };

  /* ---- Dates: tasks use local 'YYYY-MM-DD' keys ---- */
  const LOCALE = navigator.language || 'en-US';
  const pad = (n) => String(n).padStart(2, '0');
  const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const T = () => toKey(new Date());
  const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return toKey(d); };
  const addMonths = (k, n) => {
    const d = fromKey(k); const day = d.getDate();
    d.setDate(1); d.setMonth(d.getMonth() + n);
    d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
    return toKey(d);
  };
  const diffDays = (a, b) => Math.round((fromKey(b) - fromKey(a)) / 864e5);
  const fmt = (k, o) => fromKey(k).toLocaleDateString(LOCALE, o);
  const wdShort = (k) => fmt(k, { weekday: 'short' });
  const wdLong = (k) => fmt(k, { weekday: 'long' });
  const shortDate = (k) => fmt(k, { weekday: 'short', month: 'short', day: 'numeric' });
  const monthDay = (k) => fmt(k, fromKey(k).getFullYear() === new Date().getFullYear()
    ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' });
  function relDay(k, long = false) {
    const n = diffDays(T(), k);
    if (n === 0) return 'Today';
    if (n === 1) return 'Tomorrow';
    if (n === -1) return 'Yesterday';
    if (n > 1 && n < 7) return long ? wdLong(k) : wdShort(k);
    return monthDay(k);
  }
  const fmtTime = (t) => {
    if (!t) return '';
    const [h, m] = t.split(':').map(Number); const d = new Date(); d.setHours(h, m, 0, 0);
    return d.toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' });
  };
  const fmtStamp = (ts) => new Date(ts).toLocaleString(LOCALE, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  function nextWeekday(from, wd, includeToday = false) {
    const d = fromKey(from); let delta = (wd - d.getDay() + 7) % 7;
    if (delta === 0 && !includeToday) delta = 7;
    d.setDate(d.getDate() + delta); return toKey(d);
  }
  function quickDates() {
    const t = T();
    return { today: t, tomorrow: addDays(t, 1), weekend: nextWeekday(t, 6), nextWeek: nextWeekday(t, 1) };
  }
  const weekendLabel = () => ([0, 6].includes(new Date().getDay()) ? 'Next weekend' : 'This weekend');

  /* ============================== Icons ============================== */

  const P = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="16" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    flag: '<path d="M5.5 21V4"/><path d="M5.5 4.5h12l-2.6 4.25 2.6 4.25h-12z"/>',
    done: '<circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.7 2.7L16.2 9.5"/>',
    check: '<path d="M5 12.5 9.5 17 19 7.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    chevDown: '<path d="m6 9 6 6 6-6"/>',
    chevLeft: '<path d="m15 6-6 6 6 6"/>',
    chevRight: '<path d="m9 6 6 6-6 6"/>',
    bell: '<path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 8 2.5 8h-17S6 15 6 9z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
    note: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12.2A2 2 0 0 0 9 21h6a2 2 0 0 0 2-1.8L18 7M9 7V4.5h6V7"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3 2"/>',
    carry: '<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4.5V9h-4.5"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
    settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 20h14"/>',
    upload: '<path d="M12 16V5M7.5 9.5 12 5l4.5 4.5M5 20h14"/>',
    calPlus: '<rect x="3.5" y="5" width="17" height="16" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/>',
    tag: '<path d="M3.5 12.2V5A1.5 1.5 0 0 1 5 3.5h7.2l8.3 8.3-8.7 8.7z"/><circle cx="8" cy="8" r="1.4"/>',
    sunrise: '<path d="M12 3v4M5.6 9.6 7 11M18.4 9.6 17 11M3 18h18M7 18a5 5 0 0 1 10 0M7 21.5h10"/>',
    coffee: '<path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5V6M12 3.5V6"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    subtasks: '<path d="m3.5 6.5 1.5 1.5 2.5-2.5M3.5 12.5 5 14l2.5-2.5M3.5 18.5 5 20l2.5-2.5M11 7h9.5M11 13h9.5M11 19h9.5"/>',
    install: '<rect x="5" y="2.5" width="14" height="19" rx="3"/><path d="M12 7v7M9 11l3 3 3-3M10 18.5h4"/>',
  };
  const icon = (name, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[name]}</svg>`;
  const CHECK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 9.5 17 19 7.5"/></svg>';
  const LOGO = '<svg class="brand-logo" viewBox="0 0 512 512" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7C7FF7"/><stop offset="1" stop-color="#5B4BE8"/></linearGradient></defs><rect width="512" height="512" rx="116" fill="url(#lg)"/><circle cx="256" cy="268" r="140" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="28"/><path d="M186 270l50 50 96-104" fill="none" stroke="#fff" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"/><circle cx="355" cy="169" r="34" fill="#FF7A59"/></svg>';

  /* ============================== State ============================== */

  const KEY = 'doday.v1';
  const ACCENTS = { indigo: '#6366F1', blue: '#2F7CF6', teal: '#0EA58A', rose: '#E5487A', grape: '#9B51E0' };
  const CAT_COLORS = ['#3B82F6', '#F97316', '#8B5CF6', '#10B981', '#EC4899', '#EAB308', '#06B6D4', '#EF4444', '#64748B'];
  const REMINDERS = { at: 'On the day', '1h': '1 hour before', '1d': '1 day before' };
  const DEFAULT_SETTINGS = { theme: 'system', accent: 'indigo', sound: true, remindTime: '09:00', autoRemind: true, flaggedFirst: true, doneCollapsed: false };
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const TIME_RE = /^\d{2}:\d{2}$/;
  const hexRgb = (h) => { const n = parseInt(h.slice(1), 16); return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`; };

  function newTask(fields = {}) {
    return {
      id: uid(), title: '', notes: '', flagged: false, done: false, doneAt: null, createdAt: Date.now(),
      date: T(), time: null, cat: null, subtasks: [], reminders: [], fired: {}, order: 0, ...fields,
    };
  }

  function defaultState() {
    const t = T();
    const sub = (title, done = false) => ({ id: uid(), title, done });
    return {
      v: 1,
      cats: [
        { id: 'personal', name: 'Personal', color: '#3B82F6' },
        { id: 'work', name: 'Work', color: '#F97316' },
        { id: 'study', name: 'Study', color: '#8B5CF6' },
        { id: 'health', name: 'Health', color: '#10B981' },
      ],
      tasks: [
        newTask({ title: 'Welcome to Doday! Tap the circle to complete a task', order: 0 }),
        newTask({ title: 'Flag what matters most — it stays at the top', flagged: true, order: 1 }),
        newTask({
          title: 'Try quick add: “Call mom tomorrow 6pm #personal !”', order: 2,
          notes: 'Quick add understands dates (today, tomorrow, friday, next week, dec 24, in 3 days), times (6pm, 18:30, at 7), lists (#work) and ! for important.',
        }),
        newTask({
          title: 'Open a task to add subtasks, notes and reminders', cat: 'personal', order: 3,
          subtasks: [sub('Open this task', true), sub('Set a due date'), sub('Pick the “1 day before” reminder')],
        }),
        newTask({ title: 'Reschedule with a swipe, long-press or right-click', cat: 'work', date: addDays(t, 1), order: 4 }),
      ],
      settings: { ...DEFAULT_SETTINGS },
    };
  }

  function migrate(s) {
    const out = { v: 1, tasks: [], cats: [], settings: { ...DEFAULT_SETTINGS, ...((s && s.settings) || {}) } };
    out.cats = (Array.isArray(s && s.cats) ? s.cats : [])
      .filter((c) => c && c.id && c.name)
      .map((c) => ({ id: String(c.id), name: String(c.name).slice(0, 40), color: /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : CAT_COLORS[0] }));
    out.tasks = (Array.isArray(s && s.tasks) ? s.tasks : [])
      .filter((x) => x && x.id && typeof x.title === 'string')
      .map((x, i) => newTask({
        ...x,
        id: String(x.id),
        title: x.title.slice(0, 300),
        date: DATE_RE.test(x.date) ? x.date : T(),
        time: TIME_RE.test(x.time || '') ? x.time : null,
        notes: typeof x.notes === 'string' ? x.notes : '',
        flagged: !!x.flagged,
        done: !!x.done,
        doneAt: x.done ? (Number(x.doneAt) || Date.now()) : null,
        cat: x.cat && out.cats.some((c) => c.id === x.cat) ? x.cat : null,
        subtasks: Array.isArray(x.subtasks) ? x.subtasks.filter((st) => st && typeof st.title === 'string').map((st) => ({ id: String(st.id || uid()), title: st.title, done: !!st.done })) : [],
        reminders: Array.isArray(x.reminders) ? x.reminders.filter((r) => r in REMINDERS) : [],
        fired: x.fired && typeof x.fired === 'object' ? x.fired : {},
        order: Number.isFinite(x.order) ? x.order : i,
        createdAt: Number(x.createdAt) || Date.now(),
      }));
    if (!ACCENTS[out.settings.accent]) out.settings.accent = 'indigo';
    if (!TIME_RE.test(out.settings.remindTime)) out.settings.remindTime = '09:00';
    if (!['system', 'light', 'dark'].includes(out.settings.theme)) out.settings.theme = 'system';
    return out;
  }

  let firstRun = false;
  function load() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { /* storage blocked */ }
    if (!raw) { firstRun = true; return defaultState(); }
    try { return migrate(JSON.parse(raw)); } catch (e) {
      console.error('Could not read saved tasks', e);
      try { localStorage.setItem(KEY + '.corrupt-' + Date.now(), raw); } catch (err) { /* ignore */ }
      return defaultState();
    }
  }

  let state = load();
  let saveTimer = null;
  function save() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 150); }
  function saveNow() {
    clearTimeout(saveTimer); saveTimer = null;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.error(e); toast('Couldn’t save — storage may be full or blocked'); }
  }
  addEventListener('pagehide', saveNow);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });

  const getTask = (id) => state.tasks.find((x) => x.id === id);
  const getCat = (id) => state.cats.find((c) => c.id === id);
  const openTasks = () => state.tasks.filter((x) => !x.done);
  const sortTasks = (list) => {
    const ff = state.settings.flaggedFirst;
    return list.slice().sort((a, b) => (ff ? Number(b.flagged) - Number(a.flagged) : 0) || a.order - b.order);
  };
  const todayTasks = () => sortTasks(openTasks().filter((x) => x.date <= T()));
  const doneToday = () => state.tasks.filter((x) => x.done && x.doneAt && toKey(new Date(x.doneAt)) === T()).sort((a, b) => b.doneAt - a.doneAt);
  const countToday = () => openTasks().filter((x) => x.date <= T()).length;
  const countUpcoming = () => openTasks().filter((x) => x.date > T()).length;
  const countImportant = () => openTasks().filter((x) => x.flagged).length;
  const countCat = (id) => openTasks().filter((x) => x.cat === id).length;

  /* ============================== DOM ============================== */

  const app = $('#app');
  const sidebar = $('#sidebar');
  const scrim = $('#scrim');
  const main = $('#main');
  const header = $('#viewHeader');
  const viewBody = $('#viewBody');
  const detail = $('#detail');
  const tabbar = $('#tabbar');
  const fab = $('#fab');
  const toasts = $('#toasts');
  const popRoot = $('#popRoot');
  const settingsDlg = $('#settings');
  const importFile = $('#importFile');
  const composer = $('#composer');
  const cInput = $('#composerInput');
  const cChips = $('#composerChips');

  $('#composerPlus').innerHTML = icon('plus');
  $('[data-tool="date"]', composer).innerHTML = icon('calendar');
  $('[data-tool="flag"]', composer).innerHTML = icon('flag');
  $('[data-tool="cat"]', composer).innerHTML = icon('tag');
  fab.innerHTML = icon('plus');

  let view = { name: 'today', cat: null };
  let detailId = null;
  const ui = { newList: false, askedNotif: false, composer: { explicit: {}, ignore: new Set(), ctxDate: null } };
  let installEvt = null;

  /* ============================== Theme ============================== */

  const isDark = () => document.documentElement.dataset.theme === 'dark';
  function applyTheme() {
    const s = state.settings;
    const dark = s.theme === 'dark' || (s.theme === 'system' && darkMQ.matches);
    const root = document.documentElement;
    root.dataset.theme = dark ? 'dark' : 'light';
    const acc = ACCENTS[s.accent] || ACCENTS.indigo;
    const rgb = hexRgb(acc);
    root.style.setProperty('--accent', acc);
    root.style.setProperty('--accent-rgb', rgb);
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = dark ? '#0B0B0F' : '#F5F5F1';
    try { localStorage.setItem('doday.boot', JSON.stringify({ theme: s.theme, accent: acc, accentRgb: rgb })); } catch (e) { /* ignore */ }
  }

  /* ============================== Rendering ============================== */

  function renderAll() {
    renderNav(); renderTabbar(); renderHeader(); renderComposer(); renderBody();
  }

  function refresh() {
    const ae = document.activeElement;
    const focusId = ae && ae.classList && ae.classList.contains('task') ? ae.closest('.task-item')?.dataset.id : null;
    renderNav(); renderHeader(); renderBody();
    if (focusId) rowEl(focusId)?.querySelector('.task')?.focus({ preventScroll: true });
  }
  const refreshSoon = debounce(refresh, 220);
  const rowEl = (id) => viewBody.querySelector(`.task-item[data-id="${CSS.escape(id)}"]`);

  /* Animate list changes: measure, re-render, then slide items from old to new spots. */
  function flip(fn) {
    const before = new Map();
    $$('.task-item', viewBody).forEach((el) => before.set(el.dataset.id, el.getBoundingClientRect()));
    fn();
    if (reduceMotion.matches) return;
    $$('.task-item', viewBody).forEach((el) => {
      const b = before.get(el.dataset.id);
      const a = el.getBoundingClientRect();
      if (!b) {
        el.animate([{ opacity: 0, transform: 'translateY(-6px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
        return;
      }
      const dy = b.top - a.top;
      if (Math.abs(dy) > 1) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
  }

  /* ---- Sidebar ---- */
  const NAV = [
    { name: 'today', label: 'Today', icon: 'sun', cls: 'i-today', count: countToday },
    { name: 'upcoming', label: 'Upcoming', icon: 'calendar', cls: 'i-upcoming', count: countUpcoming },
    { name: 'important', label: 'Important', icon: 'flag', cls: 'i-flag', count: countImportant },
    { name: 'completed', label: 'Completed', icon: 'done', cls: 'i-done', count: null },
  ];
  function renderNav() {
    if (document.activeElement && document.activeElement.id === 'newListInput') return;
    const active = (n, c = null) => view.name === n && (n !== 'cat' || view.cat === c);
    sidebar.innerHTML = `
      <div class="brand">${LOGO}<span>Doday</span></div>
      <nav class="nav">
        ${NAV.map((n) => `<button class="nav-item${active(n.name) ? ' active' : ''}" data-nav="${n.name}">${icon(n.icon, n.cls)}<span class="nav-label">${n.label}</span>${n.count ? `<span class="nav-count">${n.count() || ''}</span>` : ''}</button>`).join('')}
      </nav>
      <div class="side-section">
        <div class="side-head"><span>Lists</span><button class="icon-btn sm" data-act="new-list" aria-label="New list" title="New list">${icon('plus')}</button></div>
        <div class="nav">
          ${state.cats.map((c) => `<button class="nav-item${active('cat', c.id) ? ' active' : ''}" data-nav="cat" data-cat="${esc(c.id)}"><i class="cat-dot" style="background:${c.color}"></i><span class="nav-label">${esc(c.name)}</span><span class="nav-count">${countCat(c.id) || ''}</span></button>`).join('')}
          ${ui.newList ? '<input class="new-list-input" id="newListInput" placeholder="List name, then Enter" maxlength="40" aria-label="New list name">' : ''}
        </div>
      </div>
      <div class="side-foot">
        ${installEvt ? `<button class="install-btn" data-act="install">${icon('install')}<span>Install app</span></button>` : ''}
        <div class="side-foot-row">
          <button class="nav-item" data-act="settings">${icon('settings')}<span>Settings</span></button>
          <button class="icon-btn" data-act="theme" aria-label="Switch to ${isDark() ? 'light' : 'dark'} mode" title="Switch to ${isDark() ? 'light' : 'dark'} mode">${icon(isDark() ? 'sun' : 'moon')}</button>
        </div>
      </div>`;
  }

  function renderTabbar() {
    const tabs = [['today', 'Today', 'sun'], ['upcoming', 'Upcoming', 'calendar'], ['important', 'Important', 'flag']];
    const more = view.name === 'completed' || view.name === 'cat';
    tabbar.innerHTML = tabs.map(([n, l, i]) => `<button class="tab${view.name === n ? ' active' : ''}" data-nav="${n}">${icon(i)}<span>${l}</span></button>`).join('')
      + `<button class="tab${more ? ' active' : ''}" data-act="drawer">${icon('menu')}<span>More</span></button>`;
  }

  /* ---- Header ---- */
  const greeting = () => { const h = new Date().getHours(); return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
  const RING_C = 2 * Math.PI * 18;
  const headerHTML = (eyebrow, title, sub, extra = '', right = '') => `
    <button class="icon-btn vh-menu" data-act="drawer" aria-label="Open menu">${icon('menu')}</button>
    <div class="vh-text">${eyebrow ? `<div class="vh-eyebrow">${eyebrow}</div>` : ''}<h1 class="vh-title">${title}</h1>${sub ? `<div class="vh-sub">${sub}</div>` : ''}${extra}</div>${right}`;

  function renderHeader() {
    const t = T();
    const key = `${view.name}:${view.cat || ''}:${t}`;
    if (view.name === 'today') {
      const done = doneToday().length;
      const total = countToday() + done;
      if (header.dataset.key === key) { updateRing(done, total); return; }
      header.dataset.key = key;
      header.innerHTML = headerHTML(greeting(), `${icon('sun', 'i-today')}Today`, fmt(t, { weekday: 'long', month: 'long', day: 'numeric' }), '',
        '<div class="ring" id="ring" hidden><svg viewBox="0 0 44 44"><circle class="ring-bg" cx="22" cy="22" r="18"/><circle class="ring-fg" cx="22" cy="22" r="18"/></svg><span></span></div>');
      updateRing(done, total, true);
      return;
    }
    header.dataset.key = key;
    if (view.name === 'upcoming') {
      header.innerHTML = headerHTML('', `${icon('calendar', 'i-upcoming')}Upcoming`, 'Plan ahead — the next two weeks at a glance', weekStrip());
    } else if (view.name === 'important') {
      const n = countImportant();
      header.innerHTML = headerHTML('', `${icon('flag', 'i-flag')}Important`, n ? `${plural(n, 'flagged task')} to focus on` : 'Your flagged tasks live here');
    } else if (view.name === 'completed') {
      const n = state.tasks.filter((x) => x.done).length;
      header.innerHTML = headerHTML('', `${icon('done', 'i-done')}Completed`, n ? `${plural(n, 'task')} done — nice work` : 'Your finished tasks');
    } else if (view.name === 'cat') {
      const c = getCat(view.cat);
      if (!c) { setView('today'); return; }
      const n = countCat(c.id);
      header.innerHTML = headerHTML('', `<i class="cat-dot lg" style="background:${c.color}"></i>${esc(c.name)}`, n ? `${plural(n, 'open task')}` : 'No open tasks');
    }
  }

  function updateRing(done, total, fromZero = false) {
    const ring = $('#ring', header);
    if (!ring) return;
    ring.hidden = total === 0;
    const fg = $('.ring-fg', ring);
    fg.style.strokeDasharray = RING_C;
    if (fromZero) { fg.style.transition = 'none'; fg.style.strokeDashoffset = RING_C; fg.getBoundingClientRect(); fg.style.transition = ''; }
    requestAnimationFrame(() => { fg.style.strokeDashoffset = total ? RING_C * (1 - done / total) : RING_C; });
    $('span', ring).textContent = `${done}/${total}`;
    ring.title = `${done} of ${total} done today`;
    ring.classList.toggle('complete', total > 0 && done === total);
  }

  function weekStrip() {
    const t = T(); const counts = {};
    openTasks().forEach((x) => { if (x.date >= t) counts[x.date] = (counts[x.date] || 0) + 1; });
    let html = '';
    for (let i = 0; i < 14; i++) {
      const k = addDays(t, i); const d = fromKey(k); const c = counts[k] || 0;
      const we = d.getDay() === 0 || d.getDay() === 6;
      html += `<button class="wday${i === 0 ? ' is-today' : ''}${we ? ' is-weekend' : ''}" data-goto="${k}" aria-label="${shortDate(k)}${c ? `, ${plural(c, 'task')}` : ''}"><span>${wdShort(k)}</span><b>${d.getDate()}</b><i>${'<em></em>'.repeat(Math.min(c, 3))}</i></button>`;
    }
    return `<div class="week">${html}</div>`;
  }

  /* ---- Body / views ---- */
  function renderBody() {
    let html = '';
    if (view.name === 'today') html = viewToday();
    else if (view.name === 'upcoming') html = viewUpcoming();
    else if (view.name === 'important') {
      html = viewGrouped(openTasks().filter((x) => x.flagged), {},
        ['flag', 'No important tasks', 'Tap the flag on any task to mark it as important. Flagged tasks stay at the top of your lists.']);
    } else if (view.name === 'cat') {
      const c = getCat(view.cat);
      html = viewGrouped(openTasks().filter((x) => x.cat === view.cat), { hideCat: true },
        ['list', `Nothing in ${c ? esc(c.name) : 'this list'}`, 'Add a task above — it will be filed in this list automatically.']);
    } else if (view.name === 'completed') html = viewCompleted();
    viewBody.innerHTML = html;
    markSelected();
  }

  function viewToday() {
    const t = T();
    const list = todayTasks();
    const carried = list.filter((x) => x.date < t);
    const today = list.filter((x) => x.date === t);
    const done = doneToday();
    const rows = (arr) => arr.map((x) => taskRow(x, { ctx: 'today' })).join('');
    let html = '';
    if (!list.length) {
      html += done.length
        ? emptyState('alldone', 'All done for today!', `You completed ${plural(done.length, 'task')}. Enjoy the rest of your day.`)
        : emptyState('fresh', 'A fresh start', 'Nothing planned yet. Add your first task above — or plan ahead in Upcoming.');
    } else if (carried.length) {
      html += `<section class="group">
        <div class="group-head"><span class="gh-title c-carried-title">${icon('carry')}Carried over</span><span class="gh-count">${carried.length}</span>
          <span class="gh-actions"><button class="gh-link" data-act="carry-today">Move to today</button><button class="gh-link" data-act="carry-pick">Reschedule</button></span></div>
        <ul class="task-list" data-list="carried">${rows(carried)}</ul></section>
        <section class="group">
        <div class="group-head"><span class="gh-title">${icon('sun', 'i-today')}Today</span><span class="gh-sub">${shortDate(t)}</span><span class="gh-count">${today.length || ''}</span></div>
        ${today.length ? `<ul class="task-list" data-list="today">${rows(today)}</ul>` : `<div class="group-empty">${icon('sun')}Nothing else planned for today</div>`}</section>`;
    } else {
      html += `<ul class="task-list" data-list="today">${rows(today)}</ul>`;
    }
    if (done.length) {
      const c = state.settings.doneCollapsed;
      html += `<section class="done-section"><button class="done-toggle${c ? ' collapsed' : ''}" data-act="toggle-done" aria-expanded="${!c}">${icon('chevDown')}Completed<span class="count">${done.length}</span></button>
        ${c ? '' : `<ul class="task-list done-list">${rows(done)}</ul>`}</section>`;
    }
    return html;
  }

  function viewUpcoming() {
    const t = T();
    const byDate = new Map();
    sortTasks(openTasks().filter((x) => x.date > t)).forEach((x) => {
      if (!byDate.has(x.date)) byDate.set(x.date, []);
      byDate.get(x.date).push(x);
    });
    const keys = new Set();
    for (let i = 1; i <= 7; i++) keys.add(addDays(t, i));
    byDate.forEach((_, k) => keys.add(k));
    return [...keys].sort().map((k) => groupHTML(k, byDate.get(k) || [], { showEmpty: true })).join('');
  }

  function viewGrouped(tasks, opts, empty) {
    if (!tasks.length) return emptyState(...empty);
    const t = T(); const byDate = new Map();
    sortTasks(tasks).forEach((x) => {
      const k = x.date <= t ? t : x.date;
      if (!byDate.has(k)) byDate.set(k, []);
      byDate.get(k).push(x);
    });
    return [...byDate.keys()].sort().map((k) => groupHTML(k, byDate.get(k), opts)).join('');
  }

  function viewCompleted() {
    const done = state.tasks.filter((x) => x.done).sort((a, b) => b.doneAt - a.doneAt);
    if (!done.length) return emptyState('done', 'Nothing completed yet', 'Tasks you tick off will show up here, grouped by day.');
    const byDay = new Map();
    done.forEach((x) => { const k = toKey(new Date(x.doneAt)); if (!byDay.has(k)) byDay.set(k, []); byDay.get(k).push(x); });
    return `<div class="body-actions"><button class="btn" data-act="clear-done">${icon('trash')}Clear completed</button></div>`
      + [...byDay.entries()].map(([k, list]) => `<section class="group"><div class="group-head"><span class="gh-title">${relDay(k, true)}</span><span class="gh-sub">${diffDays(k, T()) < 2 ? shortDate(k) : wdLong(k)}</span><span class="gh-count">${list.length}</span></div>
        <ul class="task-list done-list">${list.map((x) => taskRow(x, { ctx: 'completed' })).join('')}</ul></section>`).join('');
  }

  function groupHTML(k, tasks, { hideCat = false, showEmpty = false } = {}) {
    const n = diffDays(T(), k);
    let title; let sub;
    if (n <= 0) { title = 'Today'; sub = shortDate(k); }
    else if (n === 1) { title = 'Tomorrow'; sub = shortDate(k); }
    else if (n < 7) { title = wdLong(k); sub = monthDay(k); }
    else { title = monthDay(k); sub = wdLong(k); }
    const list = tasks.length
      ? `<ul class="task-list" data-date="${k}">${tasks.map((x) => taskRow(x, { hideDate: true, hideCat })).join('')}</ul>`
      : (showEmpty ? `<button class="group-empty" data-act="add-on" data-date="${k}">${icon('plus')}Add a task</button>` : '');
    return `<section class="group" id="g-${k}">
      <div class="group-head"><span class="gh-title">${n <= 0 ? icon('sun', 'i-today') : ''}${title}</span><span class="gh-sub">${sub}</span><span class="gh-count">${tasks.length || ''}</span><span class="gh-spacer"></span>
        <button class="gh-add" data-act="add-on" data-date="${k}" aria-label="Add a task for ${shortDate(k)}" title="Add a task">${icon('plus')}</button></div>${list}</section>`;
  }

  function taskRow(x, { hideDate = false, hideCat = false, ctx = '' } = {}) {
    const t = T(); const chips = [];
    if (!x.done) {
      if (x.date < t) {
        const n = diffDays(x.date, t);
        chips.push(`<span class="chip c-carried" title="Planned for ${esc(fmt(x.date, { weekday: 'long', month: 'short', day: 'numeric' }))}">${icon('carry')}${n === 1 ? 'Yesterday' : `${n} days ago`}</span>`);
      } else if (!hideDate && x.date > t) {
        chips.push(`<span class="chip">${icon('calendar')}${relDay(x.date)}</span>`);
      } else if (!hideDate && x.date === t && ctx !== 'today') {
        chips.push(`<span class="chip c-today">${icon('sun')}Today</span>`);
      }
      if (x.time) {
        const late = x.date < t || (x.date === t && dueStamp(x) < Date.now());
        chips.push(`<span class="chip${late ? ' c-overdue' : ''}">${icon('clock')}${fmtTime(x.time)}</span>`);
      }
    }
    const cat = !hideCat && getCat(x.cat);
    if (cat) chips.push(`<span class="chip"><i class="dot" style="background:${cat.color}"></i>${esc(cat.name)}</span>`);
    if (x.subtasks.length) {
      const d = x.subtasks.filter((st) => st.done).length;
      chips.push(`<span class="chip${d === x.subtasks.length ? ' c-today' : ''}" title="Subtasks">${icon('subtasks')}${d}/${x.subtasks.length}</span>`);
    }
    if (x.notes.trim()) chips.push(`<span class="chip" title="Has notes">${icon('note')}</span>`);
    if (x.reminders.length && !x.done) chips.push(`<span class="chip" title="Reminder set">${icon('bell')}</span>`);

    return `<li class="task-item" data-id="${esc(x.id)}">
      <div class="swipe-bg" aria-hidden="true"><span class="sw sw-done">${icon('check')}${x.done ? 'Undo' : 'Done'}</span><span class="sw sw-later">Reschedule${icon('calendar')}</span></div>
      <div class="task${x.flagged ? ' flagged' : ''}${x.done ? ' done' : ''}" tabindex="0" aria-label="${esc(x.title)}">
        <button class="check" role="checkbox" aria-checked="${x.done}" aria-label="${x.done ? 'Mark as not done' : 'Complete task'}" data-act="check">${CHECK_SVG}</button>
        <div class="task-body"><div class="task-title">${esc(x.title)}</div>${chips.length ? `<div class="meta">${chips.join('')}</div>` : ''}</div>
        <div class="task-actions">
          ${x.done ? '' : `<button class="row-btn resched" data-act="resched" aria-label="Reschedule" title="Reschedule">${icon('calendar')}</button>`}
          <button class="row-btn flag-btn${x.flagged ? ' on' : ''}" data-act="flag" aria-pressed="${x.flagged}" aria-label="${x.flagged ? 'Remove important flag' : 'Mark as important'}" title="${x.flagged ? 'Remove flag' : 'Mark important'}">${icon('flag')}</button>
        </div>
      </div>
    </li>`;
  }

  const ART = {
    fresh: '<circle cx="60" cy="60" r="48" class="a-soft"/><path class="a-sun" d="M36 84a24 24 0 0 1 48 0z"/><path class="a-ray" d="M60 50v-9M79 60l6-6M41 60l-6-6M88 76h7M25 76h7"/><path class="a-ground" d="M24 84h72"/>',
    alldone: '<circle cx="60" cy="60" r="48" class="a-soft"/><circle cx="60" cy="60" r="26" class="a-acc"/><path class="a-chk" d="M49 60.5l7.5 7.5L72 52.5"/><path class="a-spark" d="M24 34l4 4M96 30l-4 4M98 88l-5-2M22 86l5-3M60 16v6"/><circle cx="90" cy="50" r="3.5" class="a-dot1"/><circle cx="29" cy="62" r="3" class="a-dot2"/>',
    flag: '<circle cx="60" cy="60" r="48" class="a-soft"/><g transform="translate(34 32) scale(2.2)"><path d="M5.5 21V4" class="a-stroke"/><path d="M5.5 4.5h12l-2.6 4.25 2.6 4.25h-12z" class="a-flag"/></g>',
    done: '<circle cx="60" cy="60" r="48" class="a-soft"/><circle cx="60" cy="60" r="24" fill="none" class="a-line"/><path class="a-line" d="M50 60.5l7 7L71 53"/>',
    list: '<circle cx="60" cy="60" r="48" class="a-soft"/><path class="a-line" d="M48 46h28M48 60h28M48 74h18"/><circle cx="40" cy="46" r="2.5" class="a-acc"/><circle cx="40" cy="60" r="2.5" class="a-acc"/><circle cx="40" cy="74" r="2.5" class="a-acc"/>',
  };
  const emptyState = (kind, title, text) => `<div class="empty"><svg class="art" viewBox="0 0 120 120" aria-hidden="true">${ART[kind]}</svg><h3>${title}</h3><p>${text}</p></div>`;

  function markSelected() {
    $$('.task-item', viewBody).forEach((el) => el.classList.toggle('selected', el.dataset.id === detailId));
  }

  /* ============================== Composer & quick-add parsing ============================== */

  const MONTH_RE = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
  const MONTHS3 = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const WD_ABBR = { sun: 0, mon: 1, tue: 2, tues: 2, wed: 3, thu: 4, thur: 4, thurs: 4, fri: 5, sat: 6 };
  const NUMWORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  const PRE = '(?:(?:due|by|on|for)\\s+)?';

  function findToken(s, body, flags = 'i') {
    const m = new RegExp(`(^|[\\s(])(${body})(?=$|[\\s,.;:!?)])`, flags).exec(s);
    if (!m) return null;
    const start = m.index + m[1].length;
    return { text: m[2], start, end: start + m[2].length, g: m.slice(3) };
  }
  function weekdayDate(wd, mod) {
    const t = T();
    if ((mod || '').toLowerCase() === 'next') return addDays(nextWeekday(t, 1), (wd + 6) % 7);
    return nextWeekday(t, wd, true);
  }
  function monthDate(mi, day) {
    if (mi < 0 || !(day >= 1 && day <= 31)) return null;
    const y = new Date().getFullYear();
    let d = new Date(y, mi, day);
    if (d.getMonth() !== mi) return null;
    if (toKey(d) < T()) d = new Date(y + 1, mi, day);
    return toKey(d);
  }
  function matchCat(name) {
    const n = name.toLowerCase();
    const norm = (c) => c.name.toLowerCase().replace(/\s+/g, '');
    return state.cats.find((c) => norm(c) === n) || state.cats.find((c) => norm(c).startsWith(n)) || null;
  }

  /* Understands: !, #list, times (6pm, 18:30, at 7, noon) and dates (today, tonight, tomorrow,
     weekday names, next week, this weekend, in 3 days, dec 24, 24 dec). */
  function parseQuick(text, ignore) {
    let s = text; const t = T(); let tok;
    const res = { title: text.trim(), date: null, time: null, flagged: false, cat: null, tonight: false, tokens: {} };
    const cut = (k) => { s = s.slice(0, k.start) + ' ' + s.slice(k.end); };

    if (!ignore.has('flag') && (tok = findToken(s, '!{1,3}'))) { res.flagged = true; res.tokens.flag = tok.text; cut(tok); }
    if (!ignore.has('cat') && (tok = findToken(s, '#([\\p{L}\\p{N}_-]+)', 'iu'))) {
      const c = matchCat(tok.g[0]);
      if (c) { res.cat = c.id; res.tokens.cat = tok.text; cut(tok); }
    }
    if (!ignore.has('time')) {
      let val = null;
      if ((tok = findToken(s, '(?:at\\s+|@\\s*)?(\\d{1,2})(?::([0-5]\\d))?\\s*([ap])\\.?m\\.?'))) {
        let h = +tok.g[0]; const m = +(tok.g[1] || 0); const pm = tok.g[2].toLowerCase() === 'p';
        if (h >= 1 && h <= 12) { if (pm && h < 12) h += 12; if (!pm && h === 12) h = 0; val = `${pad(h)}:${pad(m)}`; }
      } else if ((tok = findToken(s, '(?:at\\s+|@\\s*)?([01]?\\d|2[0-3]):([0-5]\\d)'))) {
        val = `${pad(+tok.g[0])}:${tok.g[1]}`;
      } else if ((tok = findToken(s, '(?:at|@)\\s*(\\d{1,2})'))) {
        let h = +tok.g[0]; if (h >= 1 && h <= 7) h += 12; if (h <= 23) val = `${pad(h)}:00`;
      } else if ((tok = findToken(s, '(?:at\\s+)?(?:noon|midday)'))) {
        val = '12:00';
      }
      if (tok && val) { res.time = val; res.tokens.time = tok.text; cut(tok); }
    }
    if (!ignore.has('date')) {
      const tries = [
        [`${PRE}today`, () => t],
        ['tonight', () => { res.tonight = true; return t; }],
        [`${PRE}(?:the\\s+)?day\\s+after\\s+tomorrow`, () => addDays(t, 2)],
        [`${PRE}(?:tomorrow|tmrw|tmr|tomorow|tommorow|tommorrow)`, () => addDays(t, 1)],
        [`${PRE}(?:this\\s+|the\\s+)?weekend`, () => nextWeekday(t, 6, true)],
        [`${PRE}next\\s+week`, () => nextWeekday(t, 1)],
        [`${PRE}next\\s+month`, () => addMonths(t, 1)],
        ['in\\s+(\\d{1,3}|an?|one|two|three|four|five|six|seven|eight|nine|ten)\\s+(days?|weeks?|months?)', (g) => {
          const n = /^\d/.test(g[0]) ? +g[0] : NUMWORDS[g[0].toLowerCase()];
          const u = g[1][0].toLowerCase();
          return u === 'd' ? addDays(t, n) : u === 'w' ? addDays(t, 7 * n) : addMonths(t, n);
        }],
        [`${PRE}(?:(next|this)\\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)`, (g) => weekdayDate(WEEKDAYS.indexOf(g[1].toLowerCase()), g[0])],
        ['(?:(?:due|by)\\s+)?(next|this|on)\\s+(sun|mon|tues?|wed|thu(?:rs?)?|fri|sat)', (g) => weekdayDate(WD_ABBR[g[1].toLowerCase()], g[0])],
        [`${PRE}(${MONTH_RE})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?`, (g) => monthDate(MONTHS3.indexOf(g[0].slice(0, 3).toLowerCase()), +g[1])],
        [`${PRE}(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH_RE})`, (g) => monthDate(MONTHS3.indexOf(g[1].slice(0, 3).toLowerCase()), +g[0])],
      ];
      for (const [re, fn] of tries) {
        const k = findToken(s, re);
        if (!k) continue;
        const v = fn(k.g);
        if (v) { res.date = v; res.tokens.date = k.text; cut(k); break; }
      }
    }
    const title = s.replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').trim()
      .replace(/^[,.;:\-–—]+\s*/, '').replace(/\s*[,;:\-–—]+$/, '').trim();
    res.title = title || text.trim();
    return res;
  }

  function composerDefaults() {
    const t = T();
    const d = { date: t, time: null, flagged: false, cat: null, fromView: false };
    if (view.name === 'upcoming') { d.date = addDays(t, 1); d.fromView = true; }
    if (view.name === 'important') d.flagged = true;
    if (view.name === 'cat') d.cat = view.cat;
    if (ui.composer.ctxDate) d.date = ui.composer.ctxDate;
    return d;
  }

  function composerResolve() {
    const c = ui.composer; const e = c.explicit;
    const p = parseQuick(cInput.value, c.ignore);
    const d = composerDefaults();
    const r = {
      title: p.title,
      date: e.date ?? p.date ?? d.date,
      time: e.time !== undefined ? e.time : (p.time ?? (p.tonight ? '20:00' : d.time)),
      flagged: e.flagged ?? (p.flagged || d.flagged),
      cat: e.cat !== undefined ? e.cat : (p.cat ?? d.cat),
      p,
      dateSource: e.date !== undefined ? 'explicit' : p.date ? 'parsed' : c.ctxDate ? 'ctx' : d.fromView ? 'view' : 'none',
    };
    // A time with no date that has already passed today most likely means tomorrow.
    if (r.time && r.dateSource === 'none') {
      const [h, m] = r.time.split(':').map(Number); const now = new Date();
      if (h * 60 + m <= now.getHours() * 60 + now.getMinutes()) { r.date = addDays(T(), 1); r.dateSource = 'auto'; }
    }
    return r;
  }

  const cchip = (kind, html, cls = '', removable = true) => `<span class="cchip ${cls}${removable ? '' : ' fixed'}" data-kind="${kind}">${html}${removable ? `<button type="button" data-chip-x="${kind}" aria-label="Remove">${icon('x')}</button>` : ''}</span>`;

  function renderComposer() {
    composer.hidden = view.name === 'completed';
    cInput.placeholder = view.name === 'upcoming' ? 'Add a task for later' : view.name === 'cat' ? `Add to ${getCat(view.cat)?.name || 'list'}` : 'Add a task';
    renderComposerChips();
  }

  function renderComposerChips() {
    const r = composerResolve(); const chips = [];
    if (r.dateSource !== 'none' || r.date !== T()) chips.push(cchip('date', `${icon('calendar')}${relDay(r.date)}`, '', r.dateSource !== 'view'));
    if (r.time) chips.push(cchip('time', `${icon('clock')}${fmtTime(r.time)}`));
    if (r.flagged) chips.push(cchip('flag', `${icon('flag')}Important`, 'flag', view.name !== 'important' || ui.composer.explicit.flagged !== undefined || r.p.flagged));
    const cat = r.cat && getCat(r.cat);
    if (cat) chips.push(cchip('cat', `<i class="cat-dot" style="background:${cat.color};margin:0"></i>${esc(cat.name)}`, 'cat'));
    cChips.innerHTML = chips.join('');
    cChips.hidden = !chips.length;
    $('[data-tool="flag"]', composer).classList.toggle('on', !!r.flagged);
    $('[data-tool="date"]', composer).classList.toggle('on', r.dateSource !== 'none' && r.dateSource !== 'view');
    const catBtn = $('[data-tool="cat"]', composer);
    catBtn.classList.toggle('on', !!cat);
    catBtn.style.color = cat ? cat.color : '';
  }

  function resetComposer({ keepCtx = true } = {}) {
    cInput.value = '';
    ui.composer.explicit = {};
    ui.composer.ignore = new Set();
    if (!keepCtx) ui.composer.ctxDate = null;
    renderComposerChips();
  }

  function focusComposer() {
    if (view.name === 'completed') setView('today');
    toggleDrawer(false);
    if (isMobile()) closeDetail();
    window.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    cInput.focus({ preventScroll: true });
  }

  function isVisibleInView(x) {
    const t = T();
    switch (view.name) {
      case 'today': return x.date <= t;
      case 'upcoming': return x.date > t;
      case 'important': return x.flagged;
      case 'cat': return x.cat === view.cat;
      default: return false;
    }
  }

  composer.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = cInput.value.trim();
    if (!text) return;
    const r = composerResolve();
    const x = addTask({ title: (r.title || text).slice(0, 300), date: r.date, time: r.time || null, flagged: !!r.flagged, cat: r.cat || null });
    resetComposer();
    if (!isVisibleInView(x)) {
      toast(`Added to ${relDay(x.date, true)}`, { action: { label: 'View', fn: () => setView(x.date > T() ? 'upcoming' : 'today') } });
    } else {
      rowEl(x.id)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    requestPersist();
  });

  cInput.addEventListener('input', renderComposerChips);
  cInput.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); resetComposer({ keepCtx: false }); cInput.blur(); }
  });

  composer.addEventListener('click', (e) => {
    const c = ui.composer; const ex = c.explicit;
    const x = e.target.closest('[data-chip-x]');
    if (x) {
      const r = composerResolve(); const kind = x.dataset.chipX;
      if (kind === 'date') {
        if (ex.date !== undefined) delete ex.date;
        else if (r.p.date) c.ignore.add('date');
        else if (c.ctxDate) c.ctxDate = null;
        else ex.date = T();
      } else if (kind === 'time') {
        if (r.p.time) c.ignore.add('time');
        ex.time = null;
      } else if (kind === 'flag') {
        if (r.p.flagged) c.ignore.add('flag');
        ex.flagged = false;
      } else if (kind === 'cat') {
        if (r.p.cat) c.ignore.add('cat');
        ex.cat = null;
      }
      renderComposerChips();
      cInput.focus({ preventScroll: true });
      return;
    }
    const tool = e.target.closest('[data-tool]');
    if (!tool) return;
    const r = composerResolve();
    if (tool.dataset.tool === 'flag') {
      if (r.flagged && r.p.flagged) c.ignore.add('flag');
      ex.flagged = !r.flagged;
      renderComposerChips();
      cInput.focus({ preventScroll: true });
    } else if (tool.dataset.tool === 'date') {
      openDatePicker(tool, {
        date: r.date, time: r.time, title: 'Schedule',
        onPick: ({ date, time }) => {
          ex.date = date;
          ex.time = time;
          renderComposerChips();
        },
        onClose: () => { if (!isMobile()) cInput.focus({ preventScroll: true }); },
      });
    } else if (tool.dataset.tool === 'cat') {
      openCatPicker(tool, r.cat, (id) => { ex.cat = id; renderComposerChips(); if (!isMobile()) cInput.focus({ preventScroll: true }); });
    }
  });

  /* ============================== Task actions ============================== */

  function addTask(fields) {
    const minOrder = state.tasks.reduce((m, t) => Math.min(m, t.order), 0);
    const x = newTask({ ...fields, order: minOrder - 1 });
    if (state.settings.autoRemind && x.date > T() && reminderAt(x, '1d') > Date.now()) x.reminders = ['1d'];
    armReminders(x);
    state.tasks.push(x);
    save();
    flip(refresh);
    return x;
  }

  function toggleDone(id) {
    const x = getTask(id);
    if (!x) return;
    if (!x.done) {
      const wasInToday = x.date <= T();
      const row = rowEl(id);
      if (row) {
        row.querySelector('.task')?.classList.add('done');
        burst(row.querySelector('.check'));
      }
      playDing(); haptic(12);
      x.done = true; x.doneAt = Date.now();
      save();
      setTimeout(() => {
        flip(refresh);
        if (view.name === 'today' && wasInToday && todayTasks().length === 0 && x.done) celebrate();
      }, row ? 480 : 0);
      toast(`Completed “${trunc(x.title, 32)}”`, { undo: () => { x.done = false; x.doneAt = null; save(); flip(refresh); if (detailId === id) renderDetail(); } });
    } else {
      x.done = false; x.doneAt = null;
      save();
      flip(refresh);
    }
    if (detailId === id) renderDetail();
  }

  function toggleFlag(id) {
    const x = getTask(id);
    if (!x) return;
    x.flagged = !x.flagged;
    save(); haptic(8);
    flip(refresh);
    if (x.flagged) rowEl(id)?.querySelector('.flag-btn')?.classList.add('pop-anim');
    if (detailId === id) renderDetail();
  }

  function setTaskDate(id, date, time, { silent = false } = {}) {
    const x = getTask(id);
    if (!x) return;
    const prev = { date: x.date, time: x.time };
    if (prev.date === date && (time === undefined || prev.time === time)) return;
    x.date = date;
    if (time !== undefined) x.time = time;
    if (!x.time) x.reminders = x.reminders.filter((r) => r !== '1h');
    armReminders(x); save(); flip(refresh);
    if (detailId === id) renderDetail();
    if (!silent && prev.date !== date) {
      toast(`Moved to ${relDay(date, true)}`, {
        undo: () => { Object.assign(x, prev); armReminders(x); save(); flip(refresh); if (detailId === id) renderDetail(); },
      });
    }
  }

  function setDates(ids, date) {
    const prev = ids.map((id) => getTask(id)).filter(Boolean).map((x) => ({ x, date: x.date }));
    if (!prev.length) return;
    prev.forEach(({ x }) => { x.date = date; armReminders(x); });
    save(); flip(refresh);
    toast(`Moved ${plural(prev.length, 'task')} to ${relDay(date, true)}`, {
      undo: () => { prev.forEach(({ x, date: d }) => { x.date = d; armReminders(x); }); save(); flip(refresh); },
    });
  }

  function deleteTask(id) {
    const i = state.tasks.findIndex((x) => x.id === id);
    if (i < 0) return;
    const [x] = state.tasks.splice(i, 1);
    save();
    if (detailId === id) closeDetail();
    flip(refresh);
    toast(`Deleted “${trunc(x.title, 32)}”`, { undo: () => { state.tasks.splice(Math.min(i, state.tasks.length), 0, x); save(); flip(refresh); } });
  }

  function clearCompleted() {
    const removed = state.tasks.filter((x) => x.done);
    if (!removed.length) { toast('No completed tasks to clear'); return; }
    state.tasks = state.tasks.filter((x) => !x.done);
    save(); flip(refresh);
    toast(`Cleared ${plural(removed.length, 'completed task')}`, { undo: () => { state.tasks.push(...removed); save(); flip(refresh); } });
  }

  function applyOrder(ids) {
    state.tasks.sort((a, b) => a.order - b.order).forEach((x, i) => { x.order = i; });
    const tasks = ids.map(getTask).filter(Boolean);
    const orders = tasks.map((x) => x.order).sort((a, b) => a - b);
    tasks.forEach((x, i) => { x.order = orders[i]; });
    save();
  }

  function addCat(name) {
    const c = { id: uid(), name: name.slice(0, 40), color: CAT_COLORS[state.cats.length % CAT_COLORS.length] };
    state.cats.push(c);
    save();
    return c;
  }

  function deleteCat(id) {
    const i = state.cats.findIndex((c) => c.id === id);
    if (i < 0) return;
    const [c] = state.cats.splice(i, 1);
    const affected = state.tasks.filter((x) => x.cat === id);
    affected.forEach((x) => { x.cat = null; });
    save();
    if (view.name === 'cat' && view.cat === id) setView('today'); else renderAll();
    if (detailId) renderDetail();
    toast(`Deleted list “${trunc(c.name, 24)}”`, {
      undo: () => {
        state.cats.splice(i, 0, c); affected.forEach((x) => { x.cat = id; });
        save(); renderAll(); if (settingsDlg.open) rerenderSettings(); if (detailId) renderDetail();
      },
    });
  }

  /* ============================== Views & navigation ============================== */

  function setView(name, cat = null) {
    if (view.name === name && view.cat === cat) {
      toggleDrawer(false);
      window.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
      return;
    }
    view = { name, cat };
    ui.composer.ctxDate = null;
    ui.composer.explicit = {};
    ui.composer.ignore = new Set();
    closePopover();
    toggleDrawer(false);
    renderAll();
    window.scrollTo(0, 0);
    if (!reduceMotion.matches) {
      viewBody.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
  }

  function toggleDrawer(open) {
    app.classList.toggle('drawer-open', !!open);
    scrim.hidden = !(open || (detailId && isMobile()));
  }

  /* ============================== Detail panel ============================== */

  let detailPrevTitle = '';

  function openDetail(id) {
    if (!getTask(id)) return;
    closePopover();
    toggleDrawer(false);
    detailId = id;
    renderDetail();
    detail.classList.add('open');
    detail.setAttribute('aria-hidden', 'false');
    app.classList.add('detail-open');
    scrim.hidden = !isMobile();
    detail.scrollTop = 0;
    markSelected();
    if (!isMobile()) detail.focus({ preventScroll: true });
  }

  function closeDetail() {
    if (!detailId) return;
    detailId = null;
    detail.classList.remove('open');
    detail.setAttribute('aria-hidden', 'true');
    app.classList.remove('detail-open');
    if (!app.classList.contains('drawer-open')) scrim.hidden = true;
    markSelected();
  }

  const autoGrow = (el) => { if (!el) return; el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; };

  function dateSectionHTML(x) {
    const t = T(); const q = quickDates();
    const carried = !x.done && x.date < t ? diffDays(x.date, t) : 0;
    const label = `${relDay(x.date, true)}${diffDays(t, x.date) >= 0 && diffDays(t, x.date) < 7 ? ` · ${monthDay(x.date)}` : ` · ${wdShort(x.date)}`}${x.time ? ` · ${fmtTime(x.time)}` : ''}`;
    const quick = [['today', 'Today'], ['tomorrow', 'Tomorrow'], ['weekend', 'Weekend'], ['nextWeek', 'Next week']];
    return `<div class="d-label">${icon('calendar')}Due date</div>
      <button class="d-date-btn" data-d="pick-date">${icon('calendar', carried ? 'c-carried' : 'i-upcoming')}<span class="lbl" data-d-date-label>${esc(label)}</span>${carried ? `<span class="chip c-carried">${icon('carry')}${carried === 1 ? 'Yesterday' : `${carried} days ago`}</span>` : ''}<span class="chev">${icon('chevDown')}</span></button>
      <div class="pills d-quick">${quick.map(([k, l]) => `<button class="pill${x.date === q[k] ? ' on' : ''}" data-d="when" data-when="${k}">${l}</button>`).join('')}</div>
      <div class="d-row">${icon('clock')}<span class="d-row-label">Time</span><input type="time" class="field" data-d="time" value="${x.time || ''}" aria-label="Due time">${x.time ? `<button class="icon-btn sm" data-d="clear-time" aria-label="Clear time" title="Clear time">${icon('x')}</button>` : ''}</div>`;
  }

  function remSectionHTML(x) {
    const opts = [['at', x.time ? `At ${fmtTime(x.time)}` : 'On the day'], ['1h', '1 hour before'], ['1d', '1 day before']];
    return `<div class="d-label">${icon('bell')}Reminders</div>
      <div class="pills">${opts.map(([r, l]) => `<button class="pill${x.reminders.includes(r) ? ' on' : ''}" data-d="rem" data-r="${r}" ${r === '1h' && !x.time ? 'disabled title="Set a time first"' : ''}>${r === '1d' ? icon('bell') : ''}${l}</button>`).join('')}</div>
      ${reminderNote(x)}
      <button class="btn d-ics" data-d="ics">${icon('calPlus')}Add to calendar</button>`;
  }

  function reminderNote(x) {
    const perm = notifPermission();
    if (x.done) return '<p class="d-note">This task is completed, so its reminders are paused.</p>';
    if (!x.reminders.length) {
      return `<p class="d-note">Choose when to be reminded. Reminders without a set time use ${fmtTime(state.settings.remindTime)} (change it in Settings).</p>`;
    }
    const next = nextReminder(x);
    let s = next ? `Next reminder: <b>${relDay(toKey(new Date(next)), true)} at ${fmtTime(`${pad(new Date(next).getHours())}:${pad(new Date(next).getMinutes())}`)}</b>.` : 'These reminder times have already passed.';
    if (perm === 'default') s += ' <button class="link-btn" data-d="notif">Turn on notifications</button> to get them as alerts.';
    else if (perm === 'denied') s += ' Notifications are blocked in your browser, so reminders will show inside the app.';
    else if (perm === 'unsupported') s += ' This browser can’t show notifications here — install the app, or use “Add to calendar”.';
    return `<p class="d-note">${s}</p>`;
  }

  function renderDetail() {
    const x = getTask(detailId);
    if (!x) { closeDetail(); return; }
    const t = T();
    const subDone = x.subtasks.filter((st) => st.done).length;
    const pct = x.subtasks.length ? Math.round((subDone / x.subtasks.length) * 100) : 0;
    const crumb = x.done ? 'Completed' : x.date < t ? 'Carried over' : relDay(x.date, true);
    detailPrevTitle = x.title;
    detail.innerHTML = `<div class="d-inner">
      <div class="d-grab"></div>
      <div class="d-top">
        <button class="icon-btn" data-d="close" aria-label="Close details">${icon(isMobile() ? 'chevDown' : 'x')}</button>
        <span class="d-crumb">${esc(crumb)}</span>
        <button class="d-flag${x.flagged ? ' on' : ''}" data-d="flag" aria-pressed="${x.flagged}">${icon('flag')}<span>${x.flagged ? 'Important' : 'Mark important'}</span></button>
      </div>
      <div class="d-title-row${x.done ? ' done' : ''}${x.flagged ? ' flagged' : ''}">
        <button class="check" role="checkbox" aria-checked="${x.done}" data-d="check" aria-label="${x.done ? 'Mark as not done' : 'Complete task'}">${CHECK_SVG}</button>
        <textarea class="d-title" rows="1" data-d="title" maxlength="300" aria-label="Task title" enterkeyhint="done">${esc(x.title)}</textarea>
      </div>
      <section class="d-sec" data-sec="date">${dateSectionHTML(x)}</section>
      <section class="d-sec" data-sec="rem">${remSectionHTML(x)}</section>
      <section class="d-sec">
        <div class="d-label">${icon('tag')}List</div>
        <div class="pills">${[{ id: null, name: 'None' }, ...state.cats].map((c) => `<button class="pill${x.cat === c.id ? ' on' : ''}" data-d="cat" data-cat="${esc(c.id || '')}">${c.id ? `<i class="cat-dot" style="background:${c.color}"></i>` : ''}${esc(c.name)}</button>`).join('')}</div>
      </section>
      <section class="d-sec">
        <div class="d-label">${icon('subtasks')}Subtasks${x.subtasks.length ? `<span class="right">${subDone}/${x.subtasks.length}<span class="progress"><i style="width:${pct}%"></i></span></span>` : ''}</div>
        <ul class="subtasks">
          ${x.subtasks.map((st) => `<li class="sub${st.done ? ' done' : ''}" data-sid="${esc(st.id)}"><button class="check" role="checkbox" aria-checked="${st.done}" data-d="sub-check" aria-label="Complete subtask">${CHECK_SVG}</button><input value="${esc(st.title)}" data-d="sub-title" maxlength="200" aria-label="Subtask"><button class="row-btn" data-d="sub-del" aria-label="Delete subtask" title="Delete">${icon('x')}</button></li>`).join('')}
          <li class="sub sub-add"><span class="sub-plus">${icon('plus')}</span><input placeholder="Add a subtask" data-d="sub-new" maxlength="200" enterkeyhint="done" aria-label="New subtask"></li>
        </ul>
      </section>
      <section class="d-sec">
        <div class="d-label">${icon('note')}Notes</div>
        <textarea class="d-notes" data-d="notes" placeholder="Add notes, links or details…" rows="3" aria-label="Notes">${esc(x.notes)}</textarea>
      </section>
      <div class="d-foot"><span>Created ${fmtStamp(x.createdAt)}${x.done && x.doneAt ? ` · Done ${fmtStamp(x.doneAt)}` : ''}</span><button class="danger-btn" data-d="delete">${icon('trash')}Delete</button></div>
    </div>`;
    requestAnimationFrame(() => { autoGrow($('.d-title', detail)); autoGrow($('.d-notes', detail)); });
  }

  function patchDetailSection(sec) {
    const x = getTask(detailId);
    const el = $(`[data-sec="${sec}"]`, detail);
    if (!x || !el) return;
    el.innerHTML = sec === 'date' ? dateSectionHTML(x) : remSectionHTML(x);
  }

  const subOf = (el) => { const x = getTask(detailId); const sid = el.closest('[data-sid]')?.dataset.sid; return x && x.subtasks.find((st) => st.id === sid); };

  detail.addEventListener('click', (e) => {
    const b = e.target.closest('[data-d]');
    if (!b) return;
    const x = getTask(detailId);
    if (!x) return;
    switch (b.dataset.d) {
      case 'close': closeDetail(); break;
      case 'flag': toggleFlag(x.id); break;
      case 'check': toggleDone(x.id); break;
      case 'pick-date':
        openDatePicker(b, { date: x.date, time: x.time, title: 'Due date', onPick: ({ date, time }) => setTaskDate(x.id, date, time, { silent: true }) });
        break;
      case 'when': setTaskDate(x.id, quickDates()[b.dataset.when], undefined, { silent: true }); break;
      case 'clear-time':
        x.time = null; x.reminders = x.reminders.filter((r) => r !== '1h');
        armReminders(x); save(); refresh(); renderDetail();
        break;
      case 'rem': {
        const r = b.dataset.r; const i = x.reminders.indexOf(r);
        if (i >= 0) x.reminders.splice(i, 1); else { x.reminders.push(r); maybeAskNotif(); }
        armReminders(x); save(); refresh(); patchDetailSection('rem');
        break;
      }
      case 'notif': requestNotif().then(() => patchDetailSection('rem')); break;
      case 'ics': downloadICS(x); break;
      case 'cat': x.cat = b.dataset.cat || null; save(); flip(refresh); renderDetail(); break;
      case 'sub-check': {
        const st = subOf(b); if (!st) break;
        st.done = !st.done;
        if (st.done) { haptic(8); burst(b, 8); playDing(true); }
        save(); refresh(); renderDetail();
        break;
      }
      case 'sub-del': {
        const sid = b.closest('[data-sid]').dataset.sid;
        x.subtasks = x.subtasks.filter((st) => st.id !== sid);
        save(); refresh(); renderDetail();
        break;
      }
      case 'delete': deleteTask(x.id); break;
      default: break;
    }
  });

  detail.addEventListener('input', (e) => {
    const el = e.target; const x = getTask(detailId);
    if (!x) return;
    const d = el.dataset.d;
    if (d === 'title') { autoGrow(el); x.title = el.value.replace(/\s*\n\s*/g, ' '); save(); refreshSoon(); }
    else if (d === 'notes') { autoGrow(el); x.notes = el.value; save(); refreshSoon(); }
    else if (d === 'sub-title') { const st = subOf(el); if (st) { st.title = el.value; save(); refreshSoon(); } }
  });

  detail.addEventListener('change', (e) => {
    const x = getTask(detailId);
    if (!x || e.target.dataset.d !== 'time') return;
    x.time = e.target.value || null;
    if (!x.time) x.reminders = x.reminders.filter((r) => r !== '1h');
    armReminders(x); save(); refresh();
    const lbl = $('[data-d-date-label]', detail);
    if (lbl) lbl.textContent = `${relDay(x.date, true)}${x.time ? ` · ${fmtTime(x.time)}` : ''}`;
    patchDetailSection('rem');
  });

  detail.addEventListener('keydown', (e) => {
    const el = e.target; const d = el.dataset && el.dataset.d; const x = getTask(detailId);
    if (!x) return;
    if (d === 'title' && e.key === 'Enter') { e.preventDefault(); el.blur(); }
    if (d === 'sub-new' && e.key === 'Enter') {
      e.preventDefault();
      const v = el.value.trim();
      if (!v) return;
      x.subtasks.push({ id: uid(), title: v.slice(0, 200), done: false });
      save(); refresh(); renderDetail();
      $('[data-d="sub-new"]', detail)?.focus();
    }
    if (d === 'sub-title') {
      if (e.key === 'Enter') { e.preventDefault(); $('[data-d="sub-new"]', detail)?.focus(); }
      if (e.key === 'Backspace' && !el.value) {
        e.preventDefault();
        const li = el.closest('[data-sid]'); const prev = li.previousElementSibling;
        const prevId = prev && prev.dataset.sid;
        x.subtasks = x.subtasks.filter((st) => st.id !== li.dataset.sid);
        save(); refresh(); renderDetail();
        (prevId ? $(`[data-sid="${CSS.escape(prevId)}"] input`, detail) : $('[data-d="sub-new"]', detail))?.focus();
      }
    }
  });

  detail.addEventListener('focusout', (e) => {
    const el = e.target; const x = getTask(detailId);
    if (!x || !el.dataset) return;
    if (el.dataset.d === 'title' && !el.value.trim()) { x.title = detailPrevTitle || 'Untitled task'; el.value = x.title; save(); refresh(); }
    if (el.dataset.d === 'title' && el.value.trim()) detailPrevTitle = x.title;
    if (el.dataset.d === 'sub-title' && !el.value.trim()) {
      const sid = el.closest('[data-sid]')?.dataset.sid;
      setTimeout(() => {
        const t = getTask(detailId);
        if (!t) return;
        const st = t.subtasks.find((s) => s.id === sid);
        if (st && !st.title.trim()) { t.subtasks = t.subtasks.filter((s) => s.id !== sid); save(); refresh(); renderDetail(); }
      }, 150);
    }
  });

  /* ============================== Popovers ============================== */

  let popState = null;

  function closePopover() {
    if (!popState) return;
    const { layer, onClose } = popState;
    popState = null;
    layer.remove();
    if (onClose) onClose();
  }

  function openPopover(html, anchor, { cls = '', onClose } = {}) {
    closePopover();
    const sheet = isMobile();
    const layer = document.createElement('div');
    layer.className = 'pop-layer';
    layer.innerHTML = `<div class="pop-backdrop"></div><div class="popover${sheet ? ' sheet' : ''} ${cls}" role="dialog">${html}</div>`;
    popRoot.appendChild(layer);
    const pop = $('.popover', layer);
    if (!sheet) positionPopover(pop, anchor);
    $('.pop-backdrop', layer).addEventListener('pointerdown', (e) => { e.preventDefault(); closePopover(); });
    popState = { layer, pop, onClose, sheet };
    if (!sheet) $('button:not(:disabled)', pop)?.focus({ preventScroll: true });
    return pop;
  }

  function positionPopover(pop, anchor) {
    const isEl = anchor instanceof Element;
    const r = isEl ? anchor.getBoundingClientRect() : { left: anchor.x, right: anchor.x, top: anchor.y, bottom: anchor.y };
    const pw = pop.offsetWidth; const ph = pop.offsetHeight; const m = 8;
    let left = isEl ? (r.left + pw < innerWidth - m ? r.left : r.right - pw) : r.left;
    left = clamp(left, m, innerWidth - pw - m);
    let top = r.bottom + 6;
    if (top + ph > innerHeight - m) top = Math.max(m, r.top - ph - 6);
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
  }

  function calendarHTML(month, sel) {
    const first = fromKey(month); const y = first.getFullYear(); const m = first.getMonth();
    const offset = (first.getDay() + 6) % 7;
    const dim = new Date(y, m + 1, 0).getDate();
    const t = T();
    const busy = new Set(openTasks().map((x) => x.date));
    let cells = '';
    for (let i = 0; i < offset; i++) cells += '<span></span>';
    for (let d = 1; d <= dim; d++) {
      const k = `${y}-${pad(m + 1)}-${pad(d)}`;
      cells += `<button type="button" class="cal-day${k === t ? ' is-today' : ''}${k === sel ? ' is-sel' : ''}" data-day="${k}"${k < t ? ' disabled' : ''} aria-label="${shortDate(k)}">${d}${busy.has(k) && k >= t ? '<i class="dot"></i>' : ''}</button>`;
    }
    const canPrev = month > `${t.slice(0, 7)}-01`;
    const wd = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    return `<div class="cal-head"><button type="button" data-cal-nav="-1"${canPrev ? '' : ' disabled'} aria-label="Previous month">${icon('chevLeft')}</button><span>${first.toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' })}</span><button type="button" data-cal-nav="1" aria-label="Next month">${icon('chevRight')}</button></div>
      <div class="cal-grid">${wd.map((w) => `<span class="cal-wd">${w}</span>`).join('')}${cells}</div>`;
  }

  function openDatePicker(anchor, { date, time, title = 'Schedule', onPick, onClose, allowTime = true }) {
    const t = T();
    const sel = date || t;
    let tm = time || '';
    let month = (sel < t ? t : sel).slice(0, 7) + '-01';
    const q = quickDates();
    const items = [
      ['today', 'Today', 'sun', 'i-today', wdShort(q.today)],
      ['tomorrow', 'Tomorrow', 'sunrise', 'i-tomorrow', wdShort(q.tomorrow)],
      ['weekend', weekendLabel(), 'coffee', 'i-weekend', shortDate(q.weekend)],
      ['nextWeek', 'Next week', 'arrow', 'i-nextweek', shortDate(q.nextWeek)],
    ];
    const html = `<div class="pop-head">${esc(title)}</div>
      ${items.map(([k, l, ic, cls, hint]) => `<button type="button" class="pop-item${sel === q[k] ? ' on' : ''}" data-q="${k}">${icon(ic, cls)}<span>${l}</span><span class="hint">${hint}</span></button>`).join('')}
      <div class="pop-sep"></div>
      <div class="cal" data-cal>${calendarHTML(month, sel)}</div>
      ${allowTime ? `<div class="cal-time">${icon('clock')}<span>Time</span><input type="time" class="field" value="${tm}" data-time aria-label="Time">${tm ? `<button type="button" class="icon-btn sm" data-clear-time aria-label="Clear time">${icon('x')}</button>` : ''}</div>` : ''}`;
    const pop = openPopover(html, anchor, { cls: 'date-pop', onClose });
    let current = sel;
    pop.addEventListener('click', (e) => {
      const qb = e.target.closest('[data-q]');
      if (qb) { onPick({ date: q[qb.dataset.q], time: tm || null }, 'date'); closePopover(); return; }
      const nav = e.target.closest('[data-cal-nav]');
      if (nav) { month = addMonths(month, +nav.dataset.calNav); $('[data-cal]', pop).innerHTML = calendarHTML(month, current); return; }
      const day = e.target.closest('[data-day]');
      if (day && !day.disabled) { onPick({ date: day.dataset.day, time: tm || null }, 'date'); closePopover(); return; }
      const clr = e.target.closest('[data-clear-time]');
      if (clr) { tm = ''; $('[data-time]', pop).value = ''; clr.remove(); onPick({ date: current, time: null }, 'time'); }
    });
    pop.addEventListener('change', (e) => {
      if (!e.target.matches('[data-time]')) return;
      tm = e.target.value;
      onPick({ date: current, time: tm || null }, 'time');
      if (tm && !$('[data-clear-time]', pop)) e.target.insertAdjacentHTML('afterend', `<button type="button" class="icon-btn sm" data-clear-time aria-label="Clear time">${icon('x')}</button>`);
    });
    // keep "current" in sync if parent changes date via time pick
    current = sel;
  }

  function openReschedule(id, anchor) {
    const x = getTask(id);
    if (!x) return;
    openDatePicker(anchor, { date: x.date, time: x.time, title: 'Reschedule', onPick: ({ date, time }, kind) => setTaskDate(id, date, time, { silent: kind === 'time' }) });
  }

  function openCatPicker(anchor, current, onPick) {
    const html = `<div class="pop-head">List</div>
      <button type="button" class="pop-item${!current ? ' on' : ''}" data-c="">${icon('x')}<span>No list</span></button>
      ${state.cats.map((c) => `<button type="button" class="pop-item${current === c.id ? ' on' : ''}" data-c="${esc(c.id)}"><i class="cat-dot" style="background:${c.color}"></i><span>${esc(c.name)}</span>${current === c.id ? `<span class="hint">${icon('check')}</span>` : ''}</button>`).join('')}`;
    const pop = openPopover(html, anchor);
    pop.addEventListener('click', (e) => {
      const b = e.target.closest('[data-c]');
      if (!b) return;
      closePopover();
      onPick(b.dataset.c || null);
    });
  }

  function openTaskMenu(id, anchor) {
    const x = getTask(id);
    if (!x) return;
    const q = quickDates();
    const dateItems = [['today', 'Today', 'sun', 'i-today', wdShort(q.today)], ['tomorrow', 'Tomorrow', 'sunrise', 'i-tomorrow', wdShort(q.tomorrow)], ['weekend', weekendLabel(), 'coffee', 'i-weekend', shortDate(q.weekend)], ['nextWeek', 'Next week', 'arrow', 'i-nextweek', shortDate(q.nextWeek)]];
    const html = `<div class="pop-head">${esc(x.title)}</div>
      ${x.done ? '' : `${dateItems.map(([k, l, ic, cls, hint]) => `<button type="button" class="pop-item${x.date === q[k] ? ' on' : ''}" data-m="${k}">${icon(ic, cls)}<span>${l}</span><span class="hint">${hint}</span></button>`).join('')}
      <button type="button" class="pop-item" data-m="pick">${icon('calendar')}<span>Pick a date…</span></button><div class="pop-sep"></div>`}
      <button type="button" class="pop-item" data-m="flag">${icon('flag', 'i-flag')}<span>${x.flagged ? 'Remove flag' : 'Mark important'}</span></button>
      <button type="button" class="pop-item" data-m="done">${icon('done', 'i-done')}<span>${x.done ? 'Mark as not done' : 'Complete'}</span></button>
      <button type="button" class="pop-item" data-m="open">${icon('note')}<span>Open details</span></button>
      <div class="pop-sep"></div>
      <button type="button" class="pop-item danger" data-m="delete">${icon('trash')}<span>Delete</span></button>`;
    const pop = openPopover(html, anchor, { cls: 'menu-pop' });
    pop.addEventListener('click', (e) => {
      const b = e.target.closest('[data-m]');
      if (!b) return;
      const m = b.dataset.m;
      closePopover();
      if (m in q) setTaskDate(id, q[m]);
      else if (m === 'pick') { const row = rowEl(id); openReschedule(id, row ? row.querySelector('.task') : anchor); }
      else if (m === 'flag') toggleFlag(id);
      else if (m === 'done') toggleDone(id);
      else if (m === 'open') openDetail(id);
      else if (m === 'delete') deleteTask(id);
    });
  }

  addEventListener('resize', () => { if (popState && !popState.sheet) closePopover(); });
  addEventListener('scroll', () => { if (popState && !popState.sheet) closePopover(); }, { passive: true });

  /* ============================== Gestures: drag to reorder, swipe ============================== */

  let gs = null;
  let suppressClickUntil = 0;
  let lastPointerType = 'mouse';
  const SWIPE_T = 80;

  document.addEventListener('pointerdown', (e) => { lastPointerType = e.pointerType || 'mouse'; }, true);

  viewBody.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || gs) return;
    const item = e.target.closest('.task-item');
    if (!item || e.target.closest('button, input, textarea, a')) return;
    gs = {
      id: item.dataset.id, item, task: item.querySelector('.task'), list: item.parentElement,
      x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, sy0: scrollY,
      pid: e.pointerId, type: e.pointerType, mode: 'pending',
    };
    if (e.pointerType !== 'mouse') gs.lp = setTimeout(() => { if (gs && gs.mode === 'pending') startDrag(true); }, 420);
  });

  addEventListener('pointermove', (e) => {
    if (!gs || e.pointerId !== gs.pid) return;
    gs.x = e.clientX; gs.y = e.clientY;
    const dx = gs.x - gs.x0; const dy = gs.y - gs.y0;
    if (gs.mode === 'pending') {
      if (gs.type === 'mouse') {
        if (Math.abs(dx) > 5 || Math.abs(dy) > 5) startDrag(false);
      } else if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        clearTimeout(gs.lp); gs.mode = 'swipe'; gs.task.style.transition = 'none';
      } else if (Math.abs(dy) > 10 || Math.abs(dx) > 12) {
        clearTimeout(gs.lp); gs = null; return;
      }
    }
    if (!gs) return;
    if (gs.mode === 'swipe') swipeMove(dx);
    else if (gs.mode === 'drag') dragMove();
  }, { passive: true });

  addEventListener('pointerup', (e) => { if (gs && e.pointerId === gs.pid) finishGesture(false); });
  addEventListener('pointercancel', (e) => { if (gs && e.pointerId === gs.pid) finishGesture(true); });
  viewBody.addEventListener('touchmove', (e) => { if (gs && (gs.mode === 'drag' || gs.mode === 'swipe')) e.preventDefault(); }, { passive: false });
  viewBody.addEventListener('click', (e) => {
    if (performance.now() < suppressClickUntil) { e.stopPropagation(); e.preventDefault(); }
  }, true);

  function finishGesture(cancelled) {
    const s = gs; gs = null;
    clearTimeout(s.lp);
    if (s.mode === 'swipe') { suppressClickUntil = performance.now() + 350; swipeEnd(s, cancelled); }
    else if (s.mode === 'drag') { suppressClickUntil = performance.now() + 350; dragEnd(s, cancelled); }
  }

  function swipeMove(dx) {
    const s = gs; const lim = s.task.offsetWidth * 0.42;
    let x = dx;
    if (Math.abs(x) > lim) x = Math.sign(x) * (lim + (Math.abs(x) - lim) * 0.25);
    s.task.style.transform = `translateX(${x}px)`;
    s.item.dataset.swipe = dx > 0 ? 'right' : 'left';
    const armed = Math.abs(dx) > SWIPE_T;
    if (armed !== !!s.armed) { s.armed = armed; s.item.classList.toggle('sw-armed', armed); if (armed) haptic(8); }
    s.dx = dx;
  }

  function swipeEnd(s, cancelled) {
    const dx = s.dx || 0;
    const act = !cancelled && Math.abs(dx) > SWIPE_T ? (dx > 0 ? 'done' : 'later') : null;
    s.task.style.transition = 'transform .28s cubic-bezier(.2,.8,.2,1)';
    s.task.style.transform = 'translateX(0)';
    setTimeout(() => {
      s.task.style.transition = ''; s.task.style.transform = '';
      delete s.item.dataset.swipe; s.item.classList.remove('sw-armed');
    }, 300);
    if (act === 'done') setTimeout(() => toggleDone(s.id), 140);
    if (act === 'later') openReschedule(s.id, s.task);
  }

  function startDrag(touch) {
    const s = gs;
    if (!s) return;
    if (view.name === 'completed' || s.list.classList.contains('done-list')) {
      gs = null;
      if (touch) { haptic(12); suppressClickUntil = performance.now() + 600; openTaskMenu(s.id, s.task); }
      return;
    }
    const items = $$(':scope > .task-item', s.list);
    s.mode = 'drag';
    s.items = items;
    s.index = items.indexOf(s.item);
    s.tops = items.map((el) => el.getBoundingClientRect().top + scrollY);
    s.hs = items.map((el) => el.offsetHeight);
    s.shift = s.hs[s.index] + (parseFloat(getComputedStyle(s.list).rowGap) || 8);
    s.min = 0; s.max = items.length - 1;
    if (state.settings.flaggedFirst) {
      const fl = items.map((el) => !!getTask(el.dataset.id)?.flagged);
      s.min = fl.indexOf(fl[s.index]); s.max = fl.lastIndexOf(fl[s.index]);
    }
    s.newIndex = s.index;
    s.list.classList.add('sorting');
    s.item.classList.add('dragging');
    document.body.classList.add('is-dragging');
    try { s.item.setPointerCapture(s.pid); } catch (e) { /* ignore */ }
    if (touch) haptic(15);
    closePopover();
    const tick = () => {
      if (gs !== s || s.mode !== 'drag') return;
      const edge = 70; const bottomInset = isMobile() ? 80 : 0;
      let v = 0;
      if (s.y < edge) v = -Math.ceil((edge - s.y) / 5);
      else if (s.y > innerHeight - edge - bottomInset) v = Math.ceil((s.y - (innerHeight - edge - bottomInset)) / 5);
      if (v) { window.scrollBy(0, v); dragMove(); }
      s.raf = requestAnimationFrame(tick);
    };
    s.raf = requestAnimationFrame(tick);
  }

  function dragMove() {
    const s = gs;
    const dy = (s.y + scrollY) - (s.y0 + s.sy0);
    const minDy = s.tops[s.min] - s.tops[s.index];
    const maxDy = (s.tops[s.max] + s.hs[s.max]) - (s.tops[s.index] + s.hs[s.index]);
    const cdy = clamp(dy, minDy - 16, maxDy + 16);
    s.item.style.transform = `translateY(${cdy}px)`;
    const center = s.tops[s.index] + s.hs[s.index] / 2 + cdy;
    let ni = s.index;
    for (let i = s.min; i <= s.max; i++) {
      if (i === s.index) continue;
      const mid = s.tops[i] + s.hs[i] / 2;
      if (i < s.index && center < mid && i < ni) ni = i;
      if (i > s.index && center > mid && i > ni) ni = i;
    }
    if (ni !== s.newIndex) {
      s.newIndex = ni; haptic(5);
      s.items.forEach((el, i) => {
        if (i === s.index) return;
        let sh = 0;
        if (ni > s.index && i > s.index && i <= ni) sh = -s.shift;
        if (ni < s.index && i >= ni && i < s.index) sh = s.shift;
        el.style.transform = sh ? `translateY(${sh}px)` : '';
      });
    }
  }

  function dragEnd(s, cancelled) {
    cancelAnimationFrame(s.raf);
    document.body.classList.remove('is-dragging');
    const moved = Math.hypot(s.x - s.x0, s.y - s.y0);
    if (!cancelled && s.newIndex !== s.index) {
      const ids = s.items.map((el) => el.dataset.id);
      const [m] = ids.splice(s.index, 1);
      ids.splice(s.newIndex, 0, m);
      applyOrder(ids);
      flip(() => {
        s.items.forEach((el) => { el.style.transform = ''; });
        s.list.classList.remove('sorting');
        s.item.classList.remove('dragging');
        refresh();
      });
      return;
    }
    s.item.style.transition = 'transform .2s cubic-bezier(.2,.8,.2,1)';
    s.items.forEach((el) => { el.style.transform = ''; });
    setTimeout(() => { s.item.style.transition = ''; s.item.classList.remove('dragging'); s.list.classList.remove('sorting'); }, 220);
    if (s.type !== 'mouse' && !cancelled && moved < 10) openTaskMenu(s.id, s.task);
  }

  /* ============================== Event wiring ============================== */

  viewBody.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]');
    const item = e.target.closest('.task-item');
    if (act) {
      const a = act.dataset.act; const id = item && item.dataset.id;
      if (a === 'check') { toggleDone(id); return; }
      if (a === 'flag') { toggleFlag(id); return; }
      if (a === 'resched') { openReschedule(id, act); return; }
      if (a === 'toggle-done') { state.settings.doneCollapsed = !state.settings.doneCollapsed; save(); flip(renderBody); return; }
      if (a === 'add-on') { ui.composer.ctxDate = act.dataset.date; renderComposerChips(); focusComposer(); return; }
      if (a === 'clear-done') { clearCompleted(); return; }
      if (a === 'carry-today' || a === 'carry-pick') {
        const ids = todayTasks().filter((x) => x.date < T()).map((x) => x.id);
        if (a === 'carry-today') setDates(ids, T());
        else openDatePicker(act, { date: T(), title: `Reschedule ${plural(ids.length, 'task')}`, allowTime: false, onPick: ({ date }) => setDates(ids, date) });
        return;
      }
    }
    if (item) openDetail(item.dataset.id);
  });

  viewBody.addEventListener('contextmenu', (e) => {
    const item = e.target.closest('.task-item');
    if (!item) return;
    e.preventDefault();
    if (lastPointerType !== 'mouse' && lastPointerType !== 'pen') return;
    openTaskMenu(item.dataset.id, { x: e.clientX, y: e.clientY });
  });

  viewBody.addEventListener('keydown', (e) => {
    const task = e.target;
    if (!task.classList || !task.classList.contains('task')) return;
    const id = task.closest('.task-item').dataset.id;
    const k = e.key.toLowerCase();
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (k === 'enter') { e.preventDefault(); openDetail(id); }
    else if (k === ' ') { e.preventDefault(); toggleDone(id); }
    else if (k === 'f') { e.preventDefault(); toggleFlag(id); }
    else if (k === 't') { e.preventDefault(); setTaskDate(id, T()); }
    else if (k === 'm') { e.preventDefault(); setTaskDate(id, addDays(T(), 1)); }
    else if (k === 'delete' || k === 'backspace') { e.preventDefault(); deleteTask(id); }
    else if (k === 'arrowdown' || k === 'arrowup') {
      e.preventDefault();
      const all = $$('.task', viewBody); const i = all.indexOf(task);
      all[clamp(i + (k === 'arrowdown' ? 1 : -1), 0, all.length - 1)]?.focus();
    }
  });

  main.addEventListener('click', (e) => {
    if (!detailId || isMobile()) return;
    if (e.target.closest('.task-item, .composer, button, input, .week')) return;
    closeDetail();
  });

  header.addEventListener('click', (e) => {
    if (e.target.closest('[data-act="drawer"]')) { toggleDrawer(true); return; }
    const day = e.target.closest('[data-goto]');
    if (!day) return;
    const k = day.dataset.goto;
    if (k === T()) { setView('today'); return; }
    const g = document.getElementById(`g-${k}`);
    if (g) {
      const y = g.getBoundingClientRect().top + scrollY - 16;
      window.scrollTo({ top: y, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
      g.animate([{ background: `rgba(${getComputedStyle(document.documentElement).getPropertyValue('--accent-rgb')}, .08)` }, { background: 'transparent' }], { duration: 1200, easing: 'ease-out' });
    } else {
      ui.composer.ctxDate = k;
      renderComposerChips();
      focusComposer();
    }
  });

  sidebar.addEventListener('click', (e) => {
    const n = e.target.closest('[data-nav]');
    if (n) { setView(n.dataset.nav, n.dataset.cat || null); return; }
    const a = e.target.closest('[data-act]');
    if (!a) return;
    const act = a.dataset.act;
    if (act === 'new-list') { ui.newList = true; renderNav(); $('#newListInput')?.focus(); }
    else if (act === 'settings') { toggleDrawer(false); openSettings(); }
    else if (act === 'theme') { state.settings.theme = isDark() ? 'light' : 'dark'; applyTheme(); save(); renderNav(); }
    else if (act === 'install') install();
  });

  sidebar.addEventListener('keydown', (e) => {
    if (e.target.id !== 'newListInput') return;
    if (e.key === 'Enter') {
      e.preventDefault();
      const name = e.target.value.trim();
      ui.newList = false;
      e.target.blur();
      if (name) { const c = addCat(name); setView('cat', c.id); } else renderNav();
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      ui.newList = false; e.target.value = ''; e.target.blur(); renderNav();
    }
  });

  sidebar.addEventListener('focusout', (e) => {
    if (e.target.id !== 'newListInput' || !ui.newList) return;
    const name = e.target.value.trim();
    ui.newList = false;
    setTimeout(() => { if (name) { const c = addCat(name); setView('cat', c.id); } else renderNav(); }, 0);
  });

  tabbar.addEventListener('click', (e) => {
    const n = e.target.closest('[data-nav]');
    if (n) { setView(n.dataset.nav); return; }
    if (e.target.closest('[data-act="drawer"]')) toggleDrawer(true);
  });

  scrim.addEventListener('click', () => {
    if (app.classList.contains('drawer-open')) toggleDrawer(false);
    else if (detailId) closeDetail();
  });

  fab.addEventListener('click', focusComposer);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (popState) { closePopover(); return; }
      if (settingsDlg.open) return;
      if (app.classList.contains('drawer-open')) { toggleDrawer(false); return; }
      if (detailId) {
        const wasInDetail = detail.contains(document.activeElement);
        closeDetail();
        if (wasInDetail) document.activeElement.blur();
      }
      return;
    }
    if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey || settingsDlg.open) return;
    if (e.key === 'n' || e.key === 'N' || e.key === '/') { e.preventDefault(); focusComposer(); }
    else if (['1', '2', '3', '4'].includes(e.key)) setView(['today', 'upcoming', 'important', 'completed'][+e.key - 1]);
    else if (e.key === '?') openSettings('kbd');
  });

  mobileMQ.addEventListener('change', () => {
    closePopover(); toggleDrawer(false);
    if (detailId) { scrim.hidden = !isMobile(); renderDetail(); }
  });
  darkMQ.addEventListener('change', () => { if (state.settings.theme === 'system') { applyTheme(); renderNav(); } });

  /* ============================== Toasts ============================== */

  function toast(msg, { undo, action, duration = 4500, html = false } = {}) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.innerHTML = `<span class="toast-msg">${html ? msg : esc(msg)}</span>${undo ? '<button class="toast-btn" data-t="undo">Undo</button>' : ''}${action ? `<button class="toast-btn" data-t="action">${esc(action.label)}</button>` : ''}`;
    toasts.appendChild(el);
    while (toasts.children.length > 3) toasts.firstElementChild.remove();
    let timer;
    const close = () => { clearTimeout(timer); if (!el.isConnected) return; el.classList.add('out'); setTimeout(() => el.remove(), 200); };
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-t]');
      if (!b) return;
      if (b.dataset.t === 'undo') undo(); else action.fn();
      close();
    });
    el.addEventListener('pointerenter', () => clearTimeout(timer));
    el.addEventListener('pointerleave', () => { timer = setTimeout(close, 2000); });
    timer = setTimeout(close, duration);
  }

  /* ============================== Delight: confetti, sound ============================== */

  const CONFETTI = () => [getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#6366F1', '#FF5F3C', '#F5B83D', '#22C3A6', '#8B5CF6'];

  function burst(el, n = 14) {
    if (reduceMotion.matches || !el) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2; const cy = r.top + r.height / 2;
    const colors = CONFETTI();
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i');
      p.className = 'confetti';
      const size = 4 + Math.random() * 4;
      p.style.cssText = `left:${cx}px;top:${cy}px;width:${size}px;height:${size * (Math.random() < 0.5 ? 1 : 2.2)}px;background:${colors[i % colors.length]};`;
      document.body.appendChild(p);
      const ang = (Math.PI * 2 * i) / n + Math.random() * 0.5;
      const dist = 22 + Math.random() * 26;
      p.animate([
        { transform: 'translate(-50%,-50%) scale(1) rotate(0deg)', opacity: 1 },
        { transform: `translate(calc(-50% + ${Math.cos(ang) * dist}px), calc(-50% + ${Math.sin(ang) * dist + 10}px)) scale(.5) rotate(${Math.random() * 360}deg)`, opacity: 0 },
      ], { duration: 560 + Math.random() * 260, easing: 'cubic-bezier(.15,.7,.3,1)' }).onfinish = () => p.remove();
    }
  }

  function celebrate() {
    if (reduceMotion.matches) return;
    const ring = $('#ring', header);
    const r = ring && !ring.hidden ? ring.getBoundingClientRect() : { left: innerWidth / 2, top: 120, width: 0, height: 0 };
    const ox = r.left + r.width / 2; const oy = r.top + r.height / 2;
    const colors = CONFETTI();
    for (let i = 0; i < 70; i++) {
      const p = document.createElement('i');
      p.className = 'confetti';
      const size = 5 + Math.random() * 5;
      p.style.cssText = `left:${ox}px;top:${oy}px;width:${size}px;height:${size * (Math.random() < 0.5 ? 1 : 2.4)}px;background:${colors[i % colors.length]};`;
      document.body.appendChild(p);
      const dx = (Math.random() - 0.5) * Math.min(innerWidth, 900);
      const up = -(80 + Math.random() * 180);
      const down = innerHeight * (0.45 + Math.random() * 0.5);
      p.animate([
        { transform: 'translate(-50%,-50%) rotate(0deg)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx * 0.5}px), calc(-50% + ${up}px)) rotate(${Math.random() * 360}deg)`, opacity: 1, offset: 0.3 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${down}px)) rotate(${Math.random() * 720}deg)`, opacity: 0 },
      ], { duration: 1500 + Math.random() * 900, easing: 'cubic-bezier(.2,.6,.4,1)' }).onfinish = () => p.remove();
    }
    haptic([10, 40, 10]);
  }

  let audioCtx = null;
  function playDing(soft = false) {
    if (!state.settings.sound) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const t0 = audioCtx.currentTime;
      const notes = soft ? [[1046.5, 0]] : [[880, 0], [1318.5, 0.075]];
      notes.forEach(([f, d]) => {
        const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t0 + d);
        g.gain.exponentialRampToValueAtTime(soft ? 0.05 : 0.11, t0 + d + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.32);
        o.connect(g).connect(audioCtx.destination);
        o.start(t0 + d); o.stop(t0 + d + 0.35);
      });
    } catch (e) { /* audio not available */ }
  }

  /* ============================== Reminders & notifications ============================== */

  function dueStamp(x) {
    const d = fromKey(x.date);
    const [h, m] = (x.time || state.settings.remindTime).split(':').map(Number);
    d.setHours(h, m, 0, 0);
    return d.getTime();
  }

  function reminderAt(x, r) {
    const [h, m] = (x.time || state.settings.remindTime).split(':').map(Number);
    const d = fromKey(r === '1d' ? addDays(x.date, -1) : x.date);
    d.setHours(h, m, 0, 0);
    return d.getTime() - (r === '1h' ? 36e5 : 0);
  }

  const validReminders = (x) => x.reminders.filter((r) => r in REMINDERS && (r !== '1h' || x.time));

  /* Mark reminders whose time has already passed as delivered, so editing a task never fires stale alerts. */
  function armReminders(x) {
    x.fired = {};
    const now = Date.now();
    validReminders(x).forEach((r) => { const ts = reminderAt(x, r); if (ts <= now) x.fired[`${r}@${ts}`] = 1; });
  }

  function nextReminder(x) {
    const now = Date.now();
    const times = validReminders(x).map((r) => reminderAt(x, r)).filter((ts) => ts > now);
    return times.length ? Math.min(...times) : null;
  }

  function dueText(x) {
    const n = diffDays(T(), x.date);
    const when = x.time ? ` at ${fmtTime(x.time)}` : '';
    if (n === 0) return `Due today${when}`;
    if (n === 1) return `Due tomorrow${when}`;
    if (n < 0) return 'Overdue';
    return `Due ${relDay(x.date, true)}${when}`;
  }

  function checkReminders() {
    const now = Date.now(); const due = [];
    state.tasks.forEach((x) => {
      if (x.done) return;
      validReminders(x).forEach((r) => {
        const ts = reminderAt(x, r); const key = `${r}@${ts}`;
        if (ts <= now && !x.fired[key]) { x.fired[key] = 1; due.push(x); }
      });
    });
    if (!due.length) return;
    save();
    [...new Set(due)].forEach(notify);
  }

  async function notify(x) {
    const body = dueText(x);
    toast(`${icon('bell')}<b>${esc(trunc(x.title, 34))}</b>&nbsp;· ${esc(body)}`, { html: true, duration: 9000, action: { label: 'Open', fn: () => openDetail(x.id) } });
    if (notifPermission() !== 'granted') return;
    const opts = { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: `doday-${x.id}`, data: { id: x.id } };
    try {
      const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
      if (reg) await reg.showNotification(x.title, opts);
      else new Notification(x.title, opts);
    } catch (e) { console.warn('Notification failed', e); }
  }

  const notifPermission = () => ('Notification' in window ? Notification.permission : 'unsupported');

  async function requestNotif() {
    if (!('Notification' in window)) { toast('Notifications aren’t supported here — try installing the app'); return; }
    try {
      const p = await Notification.requestPermission();
      if (p === 'granted') toast('Notifications are on');
      else if (p === 'denied') toast('Notifications were blocked — you can allow them in browser settings');
    } catch (e) { /* ignore */ }
  }

  function maybeAskNotif() {
    if (notifPermission() !== 'default' || ui.askedNotif) return;
    ui.askedNotif = true;
    toast('Want reminder alerts?', { duration: 8000, action: { label: 'Turn on', fn: () => requestNotif().then(() => { if (detailId) patchDetailSection('rem'); }) } });
  }

  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  const slug = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 40) || 'task';

  /* Calendar file (.ics) with alarms — the reliable way to get phone alerts when the app is closed. */
  function downloadICS(x) {
    const stamp = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const escI = (s) => String(s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Doday//Daily To-Do//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT', `UID:${x.id}@doday.app`, `DTSTAMP:${stamp(new Date())}`];
    const [rh, rm] = state.settings.remindTime.split(':').map(Number);
    if (x.time) {
      const s = new Date(dueStamp(x));
      L.push(`DTSTART:${stamp(s)}`, `DTEND:${stamp(new Date(+s + 30 * 60e3))}`);
    } else {
      L.push(`DTSTART;VALUE=DATE:${x.date.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${addDays(x.date, 1).replace(/-/g, '')}`);
    }
    L.push(`SUMMARY:${escI(x.title)}`);
    const desc = [x.notes.trim(), ...x.subtasks.map((st) => `${st.done ? '[x]' : '[ ]'} ${st.title}`)].filter(Boolean).join('\n');
    if (desc) L.push(`DESCRIPTION:${escI(desc)}`);
    const rems = validReminders(x).length ? validReminders(x) : ['at'];
    rems.forEach((r) => {
      let trig;
      if (x.time) trig = r === '1d' ? '-P1D' : r === '1h' ? '-PT1H' : 'PT0M';
      else { const mins = rh * 60 + rm; trig = r === '1d' ? `-PT${24 * 60 - mins}M` : `PT${mins}M`; }
      L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escI(x.title)}`, `TRIGGER:${trig}`, 'END:VALARM');
    });
    L.push('END:VEVENT', 'END:VCALENDAR');
    const fold = (l) => { let out = l.slice(0, 74); let rest = l.slice(74); while (rest.length) { out += `\r\n ${rest.slice(0, 73)}`; rest = rest.slice(73); } return out; };
    download(new Blob([`${L.map(fold).join('\r\n')}\r\n`], { type: 'text/calendar;charset=utf-8' }), `${slug(x.title)}.ics`);
    toast('Calendar file saved — open it to add the event with its alerts');
  }

  /* ============================== Settings ============================== */

  const toggleRow = (key, label, desc) => `<label class="s-row"><div><div class="s-label">${label}</div>${desc ? `<div class="s-desc">${desc}</div>` : ''}</div><span class="switch"><input type="checkbox" data-s="toggle" data-k="${key}"${state.settings[key] ? ' checked' : ''} aria-label="${esc(label)}"></span></label>`;

  function renderSettings() {
    const s = state.settings; const perm = notifPermission();
    const permText = { granted: 'On — you’ll get alerts for reminders.', denied: 'Blocked in your browser settings.', default: 'Get an alert when a reminder is due.', unsupported: 'Not available in this browser. Install the app to enable them.' }[perm];
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    settingsDlg.innerHTML = `
      <div class="s-head"><h2>Settings</h2><button class="icon-btn" data-s="close" aria-label="Close settings">${icon('x')}</button></div>
      <div class="s-body">
        <div class="s-group"><h3>Appearance</h3>
          <div class="s-row"><div class="s-label">Theme</div><div class="seg" role="group" aria-label="Theme">${['system', 'light', 'dark'].map((v) => `<button class="${s.theme === v ? 'on' : ''}" data-s="theme" data-v="${v}" aria-pressed="${s.theme === v}">${cap(v)}</button>`).join('')}</div></div>
          <div class="s-row"><div class="s-label">Accent color</div><div class="swatches">${Object.entries(ACCENTS).map(([k, c]) => `<button class="swatch${s.accent === k ? ' on' : ''}" style="background:${c}" data-s="accent" data-v="${k}" aria-label="${cap(k)}" title="${cap(k)}" aria-pressed="${s.accent === k}"></button>`).join('')}</div></div>
        </div>
        <div class="s-group"><h3>Tasks</h3>
          ${toggleRow('flaggedFirst', 'Keep important tasks at the top', 'Flagged tasks are pinned above the rest of each list.')}
          ${toggleRow('sound', 'Completion sound', 'A soft chime when you tick something off.')}
        </div>
        <div class="s-group"><h3>Reminders</h3>
          <div class="s-row"><div><div class="s-label">Notifications</div><div class="s-desc">${permText}</div></div>${perm === 'default' ? `<button class="btn primary" data-s="notif">${icon('bell')}Turn on</button>` : `<span class="s-status ${perm}">${perm === 'granted' ? 'On' : perm === 'denied' ? 'Blocked' : 'Unavailable'}</span>`}</div>
          <div class="s-row"><div><div class="s-label">Default reminder time</div><div class="s-desc">Used for tasks that don’t have a time.</div></div><input type="time" class="field" data-s="remindTime" value="${s.remindTime}" aria-label="Default reminder time"></div>
          ${toggleRow('autoRemind', 'Remind me 1 day before', 'Automatically add a “1 day before” reminder to tasks you schedule for a later day.')}
          <p class="s-note">Reminders appear while Doday is open (on a computer, also while it runs in the background). For alerts on your phone even when the app is closed, use <b>Add to calendar</b> on a task.</p>
        </div>
        <div class="s-group"><h3>Lists</h3>
          <div class="cat-edits">${state.cats.map((c) => `<div class="cat-edit" data-cid="${esc(c.id)}"><button class="cat-color" style="background:${c.color}" data-s="cat-color" aria-label="Change color of ${esc(c.name)}" title="Change color"></button><input class="field" value="${esc(c.name)}" data-s="cat-name" maxlength="40" aria-label="List name"><span class="s-desc">${countCat(c.id)} open</span><button class="icon-btn sm" data-s="cat-del" aria-label="Delete list ${esc(c.name)}" title="Delete list">${icon('trash')}</button></div>`).join('')}</div>
          <button class="btn" data-s="cat-add">${icon('plus')}New list</button>
        </div>
        <div class="s-group"><h3>Install</h3>
          ${standalone ? '<p class="s-desc">You’re using the installed app. 🎉</p>'
            : installEvt ? `<div class="s-row"><div><div class="s-label">Install Doday</div><div class="s-desc">Get its own window and an icon on your desktop or home screen.</div></div><button class="btn primary" data-s="install">${icon('install')}Install</button></div>`
            : `<p class="s-desc">${isIOS ? 'On iPhone/iPad: tap the Share button in Safari, then “Add to Home Screen”.' : 'Use your browser’s menu → “Install app” (or the install icon in the address bar). On a phone, choose “Add to Home screen”.'}</p>`}
        </div>
        <div class="s-group"><h3>Your data</h3>
          <p class="s-desc">Tasks are saved only on this device. Export a backup to move them to another device or keep them safe.</p>
          <div class="s-actions"><button class="btn" data-s="export">${icon('download')}Export backup</button><button class="btn" data-s="import">${icon('upload')}Import backup</button><button class="btn danger" data-s="clear-done">${icon('trash')}Clear completed</button></div>
        </div>
        <div class="s-group s-kbd" id="s-kbd"><h3>Keyboard shortcuts</h3>
          <div class="kbd-list">
            <span class="kbd-keys"><kbd>N</kbd><kbd>/</kbd></span><span>New task</span>
            <span class="kbd-keys"><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd><kbd>4</kbd></span><span>Today, Upcoming, Important, Completed</span>
            <span class="kbd-keys"><kbd>↑</kbd><kbd>↓</kbd></span><span>Move between tasks</span>
            <span class="kbd-keys"><kbd>Space</kbd></span><span>Complete the focused task</span>
            <span class="kbd-keys"><kbd>Enter</kbd></span><span>Open task details</span>
            <span class="kbd-keys"><kbd>F</kbd></span><span>Flag / unflag</span>
            <span class="kbd-keys"><kbd>T</kbd><kbd>M</kbd></span><span>Move to today / tomorrow</span>
            <span class="kbd-keys"><kbd>Del</kbd></span><span>Delete the focused task</span>
            <span class="kbd-keys"><kbd>Esc</kbd></span><span>Close panels and menus</span>
          </div>
        </div>
        <p class="s-foot">Doday · your day, done.</p>
      </div>`;
  }

  function rerenderSettings() {
    if (!settingsDlg.open) return;
    const sb = $('.s-body', settingsDlg); const st = sb ? sb.scrollTop : 0;
    renderSettings();
    const nb = $('.s-body', settingsDlg); if (nb) nb.scrollTop = st;
  }

  function openSettings(section) {
    closePopover();
    renderSettings();
    settingsDlg.appendChild(toasts);
    settingsDlg.showModal();
    if (section === 'kbd') $('#s-kbd', settingsDlg)?.scrollIntoView();
    else $('.s-body', settingsDlg).scrollTop = 0;
  }
  settingsDlg.addEventListener('close', () => { document.body.appendChild(toasts); renderAll(); });

  settingsDlg.addEventListener('click', (e) => {
    if (e.target === settingsDlg) { settingsDlg.close(); return; }
    const b = e.target.closest('[data-s]');
    if (!b || b.tagName === 'INPUT') return;
    const s = state.settings;
    switch (b.dataset.s) {
      case 'close': settingsDlg.close(); break;
      case 'theme': s.theme = b.dataset.v; applyTheme(); save(); rerenderSettings(); break;
      case 'accent': s.accent = b.dataset.v; applyTheme(); save(); rerenderSettings(); break;
      case 'notif': requestNotif().then(rerenderSettings); break;
      case 'install': install(); break;
      case 'cat-color': {
        const c = getCat(b.closest('[data-cid]').dataset.cid);
        c.color = CAT_COLORS[(CAT_COLORS.indexOf(c.color) + 1) % CAT_COLORS.length];
        save(); b.style.background = c.color; renderNav();
        break;
      }
      case 'cat-del': deleteCat(b.closest('[data-cid]').dataset.cid); rerenderSettings(); break;
      case 'cat-add': {
        const c = addCat('New list'); renderNav(); rerenderSettings();
        const inp = $(`[data-cid="${CSS.escape(c.id)}"] input`, settingsDlg);
        if (inp) { inp.focus(); inp.select(); }
        break;
      }
      case 'export': exportData(); break;
      case 'import': importFile.click(); break;
      case 'clear-done': clearCompleted(); break;
      default: break;
    }
  });

  settingsDlg.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.s === 'toggle') { state.settings[el.dataset.k] = el.checked; save(); }
    else if (el.dataset.s === 'remindTime' && TIME_RE.test(el.value)) { state.settings.remindTime = el.value; state.tasks.forEach(armReminders); save(); }
  });

  settingsDlg.addEventListener('input', (e) => {
    const el = e.target;
    if (el.dataset.s !== 'cat-name') return;
    const c = getCat(el.closest('[data-cid]').dataset.cid);
    if (c && el.value.trim()) { c.name = el.value.trim().slice(0, 40); save(); renderNav(); }
  });

  function exportData() {
    const data = { app: 'doday', version: 1, exportedAt: new Date().toISOString(), tasks: state.tasks, cats: state.cats, settings: state.settings };
    download(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `doday-backup-${T()}.json`);
    toast('Backup exported');
  }

  importFile.addEventListener('change', async () => {
    const f = importFile.files && importFile.files[0];
    importFile.value = '';
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data || !Array.isArray(data.tasks)) throw new Error('Not a backup');
      if (!confirm(`Replace your current tasks with the ${data.tasks.length} tasks in this backup? This can't be undone.`)) return;
      state = migrate({ tasks: data.tasks, cats: data.cats || state.cats, settings: { ...state.settings, ...(data.settings || {}) } });
      saveNow(); applyTheme(); closeDetail(); renderAll(); rerenderSettings();
      toast(`Imported ${plural(state.tasks.length, 'task')}`);
    } catch (err) {
      toast('That file isn’t a Doday backup');
    }
  });

  /* ============================== Install & offline ============================== */

  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; renderNav(); rerenderSettings(); });
  addEventListener('appinstalled', () => { installEvt = null; renderNav(); rerenderSettings(); toast('Doday is installed — find it in your apps'); });
  async function install() {
    if (!installEvt) return;
    installEvt.prompt();
    try { await installEvt.userChoice; } catch (e) { /* ignore */ }
    installEvt = null;
    renderNav(); rerenderSettings();
  }

  let persistAsked = false;
  function requestPersist() {
    if (persistAsked) return;
    persistAsked = true;
    try { navigator.storage?.persist?.().catch(() => {}); } catch (e) { /* ignore */ }
  }

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch((err) => console.warn('Service worker not registered', err)); });
    navigator.serviceWorker.addEventListener('message', (e) => {
      if (e.data && e.data.type === 'open-task' && getTask(e.data.id)) { setView('today'); openDetail(e.data.id); }
    });
  }

  /* ============================== Boot ============================== */

  applyTheme();
  if (firstRun) saveNow();
  renderAll();

  const params = new URLSearchParams(location.search);
  if (params.has('add')) setTimeout(focusComposer, 150);
  if (params.get('task') && getTask(params.get('task'))) openDetail(params.get('task'));
  if ([...params.keys()].length) history.replaceState(null, '', location.pathname);

  let lastDay = T();
  const tick = () => {
    if (T() !== lastDay) { lastDay = T(); header.dataset.key = ''; renderAll(); }
    checkReminders();
  };
  setInterval(tick, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  setTimeout(checkReminders, 1500);
})();
