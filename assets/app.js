/* ═══════════════════════════════════════════════════════════════
   الجرد السنوي — فندق الماسة 2
   تصميم وتطوير: المهندس علي كبلان (Eng. Ali Kablan)
   ═══════════════════════════════════════════════════════════════ */
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));
  const KEY = 'almasa2-inventory-v1';
  const HOTEL = 'فندق الماسة 2';
  const CREDIT = 'تصميم وتطوير المهندس علي كبلان';

  const GROUPS = [
    { id: 'public', name: 'المرافق العامة', ic: 'lobby' },
    { id: 'food', name: 'المطاعم والمقاهي', ic: 'cup' },
    { id: 'kitchen', name: 'المطابخ والمعامل', ic: 'chef' },
    { id: 'admin', name: 'الإدارة والمكاتب', ic: 'desk' },
    { id: 'other', name: 'أقسام أخرى', ic: 'box' }
  ];
  const CONDS = [
    { v: 'جيدة', cls: 'c-good' },
    { v: 'متوسطة', cls: 'c-mid' },
    { v: 'تحتاج صيانة', cls: 'c-mid' },
    { v: 'غير جيدة', cls: 'c-bad' },
    { v: 'تالفة', cls: 'c-bad' }
  ];
  const condCls = v => (CONDS.find(c => c.v === v) || { cls: 'c-mid' }).cls;

  const ICONS = {
    lobby: '<path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6"/>',
    cup: '<path d="M4 8h13v5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6zM17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 2.5c0 1.5 1 1.5 1 3M12 2.5c0 1.5 1 1.5 1 3"/>',
    chef: '<path d="M6 13.9A4 4 0 0 1 7.2 6a5 5 0 0 1 9.6 0A4 4 0 0 1 18 13.9V20H6zM6 17h12"/>',
    desk: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    box: '<path d="M21 8l-9-5-9 5 9 5zM3 8v8l9 5 9-5V8M12 13v8"/>',
    bed: '<path d="M3 18V6M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5M7 11.5a1.5 1.5 0 1 0 0-.01"/>',
    gym: '<path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11"/>',
    party: '<path d="M5.8 11.3L2 22l10.7-3.8M4 3h.01M22 8h.01M15 2h.01M22 20h.01M22 2l-2.2.7a2.9 2.9 0 0 0-1.9 3.3c.2.9-.5 1.9-1.5 1.9H16M9.2 7.4l7.4 7.4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>'
  };
  const icon = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ICONS[k] || ICONS.box}</svg>`;
  const LOC_ICON = { gym: 'gym', events: 'party', reception: 'desk' };

  let SEED = null;
  let S = null;            // الحالة المحفوظة
  let current = null;      // القسم المفتوح
  let homeTab = 'all';
  let floorSel = 1;

  /* ─────────── التخزين ─────────── */
  function defaults() {
    return { v: 1, year: new Date().getFullYear(), blank: true, committee: clone(SEED.committee), edits: {}, custom: [], typeTpl: {}, ft: {}, dirty: [], rev: 0 };
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.v === 1) {
        const st = Object.assign(defaults(), s);
        // بيانات قديمة قبل المزامنة: نعطي كل قسم معدَّل تاريخ تعديله حتى يُرفع للفريق
        for (const [id, e] of Object.entries(st.edits)) if (!st.ft['e:' + id]) st.ft['e:' + id] = e.t || 1;
        return st;
      }
    } catch (e) { /* ignore */ }
    return defaults();
  }
  /* الحفظ فوري عند كل تعديل (بدون تأخير) حتى لا يضيع أي تغيير عند إغلاق الصفحة أو تحديثها */
  let storageOk = true;
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(S));
      storageOk = true;
    } catch (e) {
      if (storageOk) toast('تعذّر الحفظ في هذا المتصفح — احفظ نسخة احتياطية من الإعدادات');
      storageOk = false;
    }
  }
  /* هل يسمح المتصفح بالحفظ؟ (وضع التصفح الخاص أو متصفحات داخل التطبيقات قد تمنعه) */
  function storageWorks() {
    try { const k = KEY + '-test'; localStorage.setItem(k, '1'); const ok = localStorage.getItem(k) === '1'; localStorage.removeItem(k); return ok; }
    catch (e) { return false; }
  }


  /* ═══════════ المزامنة بين أعضاء الفريق ═══════════
     كل قسم/إعداد حقل مستقل له تاريخ تعديل؛ الأحدث يفوز. التعديلات تُحفظ محلياً فوراً
     ثم تُرفع للخادم خلال ثانية، وتُجلب تعديلات بقية الأعضاء كل 25 ثانية. */
  const ME_KEY = KEY + '-me';
  const me = (() => { try { return Object.assign({ name: '', pin: '' }, JSON.parse(localStorage.getItem(ME_KEY))); } catch (e) { return { name: '', pin: '' }; } })();
  const saveMe = () => { try { localStorage.setItem(ME_KEY, JSON.stringify(me)); } catch (e) { /* ignore */ } };
  const Sync = { mode: 'init', state: '', inflight: false, again: false, timer: 0, loaded: false, lastAct: Date.now(), deferForm: false };

  function touch(field) {
    S.ft[field] = Math.max(Date.now(), (S.ft[field] || 0) + 1);
    if (!S.dirty.includes(field)) S.dirty.push(field);
    save();
    setStatus(Sync.mode === 'on' ? 'pending' : Sync.state);
    schedulePush();
  }
  const touchLoc = id => touch('e:' + id);
  function fieldValue(f) {
    const base = { t: S.ft[f] || Date.now(), by: me.name || '' };
    if (f === 'settings') return Object.assign(base, { year: S.year, blank: !!S.blank, committee: S.committee });
    if (f === 'custom') return Object.assign(base, { list: S.custom });
    if (f === 'typeTpl') return Object.assign(base, { map: S.typeTpl });
    const id = f.slice(2), e = S.edits[id];
    return e ? Object.assign(base, { items: e.items || null, notes: e.notes || '' }) : Object.assign(base, { deleted: true });
  }
  function applyField(f, v) {
    if (f === 'settings') { S.year = v.year || S.year; S.blank = !!v.blank; if (Array.isArray(v.committee)) S.committee = v.committee; }
    else if (f === 'custom') S.custom = Array.isArray(v.list) ? v.list : [];
    else if (f === 'typeTpl') S.typeTpl = v.map || {};
    else if (f.startsWith('e:')) {
      const id = f.slice(2);
      if (v.deleted) delete S.edits[id];
      else S.edits[id] = { items: v.items || undefined, notes: v.notes || '', t: v.t, by: v.by || '' };
    }
    S.ft[f] = v.t || 0;
  }
  function localFields() {
    return ['settings', 'custom', 'typeTpl'].concat(Object.keys(S.edits).map(id => 'e:' + id));
  }

  async function api(method, body, keepalive) {
    const h = { 'Content-Type': 'application/json' };
    if (me.pin) h['x-team-pin'] = me.pin;
    const url = 'api/state' + (method === 'GET' && Sync.loaded ? '?rev=' + (S.rev || 0) : '');
    const r = await fetch(url, { method, headers: h, body: body ? JSON.stringify(body) : undefined, cache: 'no-store', keepalive: !!keepalive });
    let j = null; try { j = await r.json(); } catch (e) { /* ignore */ }
    if (r.status === 404 || r.status === 503 || (j && j.error === 'not_configured')) { const e = new Error('local'); e.code = 'local'; throw e; }
    if (r.status === 401) { const e = new Error('pin'); e.code = 'pin'; throw e; }
    if (!r.ok || !j) { const e = new Error('net'); e.code = 'net'; throw e; }
    return j;
  }
  function onSyncError(e) {
    if (e.code === 'local') { Sync.mode = 'local'; setStatus('local'); }
    else if (e.code === 'pin') { Sync.mode = 'pin'; setStatus('pin'); }
    else setStatus('offline');
  }

  async function pull() {
    if (Sync.mode === 'local' || Sync.mode === 'pin') return;
    try {
      const j = await api('GET');
      if (Sync.mode !== 'on') Sync.mode = 'on';
      if (j.data) {
        const changed = [];
        for (const [f, v] of Object.entries(j.data)) {
          if (!v || S.dirty.includes(f)) continue;
          const lt = S.ft[f] || 0;
          if ((v.t || 0) > lt) { applyField(f, v); changed.push(f); }
          else if (lt > (v.t || 0)) S.dirty.push(f);      // نسختي أحدث ولم تُرفع بعد
        }
        // ما لدي ولا يوجد على الخادم (تعديلات قبل تفعيل المزامنة): يُرفع
        for (const f of localFields()) if (!(f in j.data) && (S.ft[f] || f.startsWith('e:')) && !S.dirty.includes(f)) S.dirty.push(f);
        S.rev = j.rev; Sync.loaded = true;
        save();
        if (changed.length) refreshViews(changed);
      }
      setStatus(S.dirty.length ? 'pending' : 'ok');
      if (S.dirty.length) schedulePush(50);
    } catch (e) { onSyncError(e); }
  }
  function schedulePush(ms) {
    if (Sync.mode !== 'on') return;
    clearTimeout(Sync.timer);
    Sync.timer = setTimeout(push, ms ?? 700);
  }
  async function push() {
    if (Sync.mode !== 'on' || !S.dirty.length) return;
    if (Sync.inflight) { Sync.again = true; return; }
    Sync.inflight = true; setStatus('saving');
    const fields = S.dirty.slice(), set = {};
    fields.forEach(f => (set[f] = fieldValue(f)));
    const sent = Object.fromEntries(fields.map(f => [f, S.ft[f]]));
    try {
      const j = await api('POST', { set });
      S.dirty = S.dirty.filter(f => S.ft[f] !== sent[f]);   // ما تغيّر أثناء الرفع يبقى للدورة التالية
      if (j.prev === S.rev) S.rev = j.rev;                   // لم يكتب أحد غيري بينهما
      save();
      setStatus(S.dirty.length ? 'pending' : 'ok');
      if (j.prev !== S.rev && j.rev !== S.rev) pull();
    } catch (e) { onSyncError(e); }
    finally {
      Sync.inflight = false;
      if (Sync.again || S.dirty.length) { Sync.again = false; if (Sync.mode === 'on' && S.dirty.length) schedulePush(400); }
    }
  }
  async function syncNow(showToast) {
    // لا نعيد حفظ النموذج إلا إذا كان في الشاشة ما يختلف عن المحفوظ (حتى لا نكتب فوق تعديلات عضو آخر)
    if (current && !$('#viewForm').hidden && JSON.stringify(readRows()) !== JSON.stringify(getItems(current))) setItems(current, readRows());
    if (Sync.mode === 'pin') return askPin();
    if (Sync.mode === 'local') { save(); if (showToast) toast('تم الحفظ على هذا الجهاز — المزامنة مع الفريق غير مفعّلة بعد (راجع الإعدادات)'); return; }
    Sync.mode = 'on';
    await pull(); await push();
    if (showToast) toast(Sync.state === 'ok' ? 'تم الحفظ ✓ — التعديلات ظاهرة لكل أعضاء الفريق' : 'لا يوجد اتصال — التعديلات محفوظة على الجهاز وستُرفع تلقائياً عند عودة الاتصال');
  }
  /* إعادة رسم ما تغيّر من أعضاء آخرين */
  function refreshViews(changed) {
    const inForm = !$('#viewForm').hidden, inSet = !$('#viewSettings').hidden;
    const focusIn = v => v.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if (inForm && current && (changed.includes('e:' + current.id) || changed.includes('settings') || changed.includes('typeTpl'))) {
      if (!findLoc(current.id)) { toast('حُذف هذا القسم من عضو آخر'); go('/'); return; }
      if (focusIn($('#viewForm'))) { Sync.deferForm = true; toast('عدّل عضو آخر هذا القسم — سيظهر التحديث عند انتهائك من الكتابة'); }
      else { renderForm(); toast('تم تحديث هذا القسم بتعديلات عضو آخر'); }
    } else if (inSet && (changed.includes('settings')) && !focusIn($('#viewSettings'))) renderSettings();
    else if (!$('#viewHome').hidden) renderHome();
    $('#yearChip').textContent = 'جرد ' + S.year;
  }
  const STATUS = {
    init: ['', '…'],
    ok: ['ok', '✓ محفوظ للجميع'],
    pending: ['pend', 'لم يُرفع بعد…'],
    saving: ['pend', 'جاري الحفظ…'],
    offline: ['warn', '⚠ غير متصل'],
    local: ['loc', '✓ محفوظ على الجهاز'],
    pin: ['warn', '🔒 رمز الفريق']
  };
  function setStatus(st) {
    Sync.state = st;
    const b = $('#syncBtn'); if (!b) return;
    const [cls, txt] = STATUS[st] || STATUS.init;
    b.className = 'sync-pill ' + cls; $('span', b).textContent = txt;
    const d = $('#syncDetail');
    if (d) d.innerHTML = {
      ok: '<b class="ok">المزامنة تعمل ✓</b> — كل تعديل يُحفظ تلقائياً ويظهر لجميع أعضاء الفريق خلال ثوانٍ.',
      pending: 'هناك تعديلات بانتظار الرفع…', saving: 'جاري رفع التعديلات…',
      offline: '<b class="warn">لا يوجد اتصال بالخادم.</b> تعديلاتك محفوظة على هذا الجهاز وستُرفع تلقائياً عند عودة الاتصال.',
      local: '<b class="warn">المزامنة غير مفعّلة بعد.</b> التعديلات تُحفظ على هذا الجهاز فقط. لتفعيلها: Vercel ← المشروع ← Storage ← أنشئ قاعدة <b>Upstash for Redis</b> واربطها بالمشروع ثم أعد النشر (الخطوات في ملف README).',
      pin: '<b class="warn">أدخل رمز الفريق</b> لتتمكن من الحفظ والمزامنة.'
    }[st] || '';
    const pinRow = $('#pinRow'); if (pinRow) pinRow.hidden = !(st === 'pin' || me.pin);
  }
  function askPin() {
    pick('رمز الفريق', `
      <p class="muted" style="margin:0 0 12px">أدخل رمز الفريق الذي حدّده مدير النظام، واكتب اسمك ليظهر بجانب تعديلاتك.</p>
      <label><span>رمز الفريق</span><input id="pinIn" type="password" inputmode="numeric" autocomplete="off" value="${esc(me.pin)}"></label>
      <label><span>اسمك</span><input id="meIn" value="${esc(me.name)}" placeholder="مثال: نديم الشلي"></label>
      <div class="pick-acts"><button class="btn gold sm" id="pinOk">دخول</button></div>`, el => {
      $('#pinIn', el).focus();
      $('#pinOk', el).onclick = async () => {
        me.pin = $('#pinIn', el).value.trim(); me.name = $('#meIn', el).value.trim(); saveMe();
        closePick(); Sync.mode = 'on'; Sync.loaded = false; await pull();
        if (Sync.mode === 'pin') toast('الرمز غير صحيح'); else { toast('تم الدخول ✓'); push(); }
      };
    });
  }
  function startSync() {
    setStatus('init');
    Sync.mode = 'on';
    pull();
    setInterval(() => {
      if (document.visibilityState !== 'visible' || Sync.mode !== 'on') return;
      if (Date.now() - Sync.lastAct > 15 * 60 * 1000) return;   // لا جلب أثناء الخمول الطويل
      pull();
    }, 25000);
    ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => {
      const idle = Date.now() - Sync.lastAct > 15 * 60 * 1000;
      Sync.lastAct = Date.now();
      if (idle && Sync.mode === 'on') pull();
    }, { passive: true }));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Sync.mode !== 'local') { Sync.lastAct = Date.now(); pull(); } });
    window.addEventListener('online', () => { if (Sync.mode !== 'local') { Sync.mode = Sync.mode === 'pin' ? 'pin' : 'on'; pull(); } });
    document.addEventListener('focusout', () => setTimeout(() => {
      if (Sync.deferForm && !$('#viewForm').contains(document.activeElement)) { Sync.deferForm = false; if (current && !$('#viewForm').hidden) renderForm(); }
    }, 50));
  }
  /* رفع أخير عند إغلاق الصفحة */
  function flushRemote() {
    if (Sync.mode !== 'on' || !S.dirty.length) return;
    const set = {}; S.dirty.forEach(f => (set[f] = fieldValue(f)));
    api('POST', { set }, true).catch(() => {});
  }
  const fmtTime = t => { try { return new Date(t).toLocaleString('ar-LY', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };

  /* ─────────── الأقسام والغرف ─────────── */
  const roomLoc = r => ({ id: 'room-' + r.no, name: `غرفة رقم ${r.no}`, group: 'rooms', room: r });
  function allFacilities() {
    return SEED.locations.map(l => ({ id: l.id, name: l.name, group: l.group, source: l.source }))
      .concat(S.custom.map(c => ({ ...c, custom: true })));
  }
  const allRooms = () => SEED.rooms.map(roomLoc);
  function findLoc(id) {
    return allFacilities().find(l => l.id === id) || allRooms().find(l => l.id === id) || null;
  }
  function defaultItems(loc) {
    if (loc.room) return clone(S.typeTpl[loc.room.type] || window.roomTemplate(loc.room));
    const seed = SEED.locations.find(l => l.id === loc.id);
    return seed ? clone(seed.items) : [];
  }
  const getItems = loc => S.edits[loc.id]?.items ? S.edits[loc.id].items : defaultItems(loc);
  const getNotes = loc => S.edits[loc.id]?.notes || '';
  const isEdited = loc => !!S.edits[loc.id];
  function setItems(loc, items) {
    S.edits[loc.id] = Object.assign(S.edits[loc.id] || {}, { items, t: Date.now(), by: me.name || '' });
    touchLoc(loc.id);
  }
  function locTitle(loc) {
    if (loc.room) return `غرفة رقم ${loc.room.no}`;
    return loc.name;
  }
  function locMeta(loc) {
    if (loc.room) { const r = loc.room; return `${r.type} · الدور ${r.floor} · ${r.bed} · سعة ${r.pax}`; }
    return (GROUPS.find(g => g.id === loc.group) || GROUPS[4]).name;
  }

  /* ─────────── التنقّل ─────────── */
  function route() {
    const h = decodeURIComponent(location.hash.slice(1));
    $('#yearChip').textContent = 'جرد ' + S.year;
    $$('.view').forEach(v => (v.hidden = true));
    $('#backBtn').hidden = !h || h === '/';
    if (h.startsWith('/loc/')) {
      const loc = findLoc(h.slice(5));
      if (loc) { current = loc; renderForm(); $('#viewForm').hidden = false; window.scrollTo(0, 0); return; }
    }
    if (h === '/settings') { renderSettings(); $('#viewSettings').hidden = false; window.scrollTo(0, 0); return; }
    current = null;
    renderHome();
    $('#viewHome').hidden = false;
  }
  const go = h => { location.hash = h; };

  /* ─────────── الرئيسية ─────────── */
  function renderHome() {
    $('#yearChip').textContent = 'جرد ' + S.year;
    const fac = allFacilities(), rooms = allRooms();
    const totalItems = fac.reduce((a, l) => a + getItems(l).length, 0);
    const edited = Object.keys(S.edits).length;
    $('#stats').innerHTML = [
      [fac.length, 'قسم ومرفق'], [rooms.length, 'غرفة'], [totalItems, 'بند في الأقسام'], [edited, 'نموذج معدَّل']
    ].map(([n, t]) => `<div class="stat"><b>${n}</b><span>${t}</span></div>`).join('');

    const counts = { all: fac.length, rooms: rooms.length };
    GROUPS.forEach(g => (counts[g.id] = fac.filter(l => l.group === g.id).length));
    const tabs = [{ id: 'all', name: 'كل الأقسام' }, ...GROUPS.filter(g => counts[g.id]), { id: 'rooms', name: 'الغرف' }];
    $('#tabs').innerHTML = tabs.map(t => `<button class="tab" role="tab" data-tab="${t.id}" aria-selected="${homeTab === t.id}">${esc(t.name)} <small>${counts[t.id]}</small></button>`).join('');

    const q = $('#q').value.trim();
    const body = $('#homeBody');
    if (q) { body.innerHTML = searchResults(q); return; }
    if (homeTab === 'rooms') { body.innerHTML = roomsView(); return; }
    const groups = homeTab === 'all' ? GROUPS : GROUPS.filter(g => g.id === homeTab);
    let html = '';
    for (const g of groups) {
      const list = fac.filter(l => l.group === g.id);
      if (!list.length) continue;
      html += `<h2 class="group-title">${esc(g.name)}</h2><div class="grid">${list.map(locCard).join('')}</div>`;
    }
    html += `<h2 class="group-title">قسم جديد</h2><div class="grid"><button class="loc new" data-act="newLoc">${icon('plus')}<span>إضافة قسم أو مرفق جديد<br><small class="muted">مثل: المغسلة، المخزن، السطح…</small></span></button></div>`;
    body.innerHTML = html;
  }
  function locCard(l) {
    const n = getItems(l).length;
    const g = GROUPS.find(x => x.id === l.group) || GROUPS[4];
    const tag = isEdited(l) ? `<span class="tag edited">معدَّل${S.edits[l.id].by ? ' · ' + esc(S.edits[l.id].by) : ''}</span>` : (l.source ? `<span class="tag">نموذج ${esc(l.source)}</span>` : '<span class="tag">جديد</span>');
    return `<button class="loc" data-open="${esc(l.id)}"><div class="ic">${icon(LOC_ICON[l.id] || g.ic)}</div>${tag}<h3>${esc(l.name)}</h3><p>${n} بند</p></button>`;
  }
  function roomsView() {
    const floors = [...new Set(SEED.rooms.map(r => r.floor))].sort((a, b) => a - b);
    const list = allRooms().filter(l => l.room.floor === floorSel);
    return `<div class="floors">${floors.map(f => `<button class="floor" data-floor="${f}" aria-pressed="${f === floorSel}">الدور ${f}</button>`).join('')}</div>
      <p class="legend"><span><i></i>تم تعديل جرد الغرفة</span><span>محتويات الغرف قالب مقترح حسب نوع الغرفة — عدّلها حسب الواقع</span></p>
      <div class="room-grid">${list.map(roomCard).join('')}</div>`;
  }
  const roomCard = l => `<button class="room${isEdited(l) ? ' edited' : ''}" data-open="${l.id}"><b>${l.room.no}</b><span>${esc(l.room.type)}</span><small>${esc(l.room.bed)}</small></button>`;
  function searchResults(q) {
    const nq = norm(q);
    const fac = allFacilities().filter(l => norm(l.name).includes(nq) || getItems(l).some(i => norm(i.n).includes(nq)));
    const rooms = allRooms().filter(l => l.room.no.includes(q) || norm(l.room.type).includes(nq));
    if (!fac.length && !rooms.length) return '<p class="empty">لا توجد نتائج مطابقة.</p>';
    let html = '';
    if (fac.length) html += `<h2 class="group-title">الأقسام (${fac.length})</h2><div class="grid">${fac.map(locCard).join('')}</div>`;
    if (rooms.length) html += `<h2 class="group-title">الغرف (${rooms.length})</h2><div class="room-grid">${rooms.slice(0, 120).map(roomCard).join('')}</div>`;
    return html;
  }
  const norm = s => String(s).replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase();

  /* ─────────── نموذج الجرد ─────────── */
  function renderForm() {
    const loc = current, items = getItems(loc);
    $('#fKicker').textContent = `جرد محتويات · سنة ${S.year}`;
    $('#fTitle').textContent = locTitle(loc);
    $('#fMeta').textContent = locMeta(loc);
    renderBadges();
    $('#notes').value = getNotes(loc);
    $('#applyTypeBtn').hidden = !loc.room;
    if (loc.room) $('#applyTypeBtn').textContent = `تطبيق هذه القائمة على كل غرف «${loc.room.type}»`;
    $('#deleteLocBtn').hidden = !loc.custom;
    $('#rows').innerHTML = items.map(rowHtml).join('');
    $('#emptyRows').hidden = items.length > 0;
    const names = new Set();
    SEED.locations.forEach(l => l.items.forEach(i => names.add(i.n)));
    Object.values(S.edits).forEach(e => (e.items || []).forEach(i => names.add(i.n)));
    $('#allNames').innerHTML = [...names].sort().map(n => `<option value="${esc(n)}">`).join('');
  }
  function renderBadges() {
    const items = getItems(current);
    const total = items.reduce((a, i) => a + (+i.q || 0), 0);
    const bad = items.filter(i => condCls(i.c) === 'c-bad').length;
    const mid = items.filter(i => condCls(i.c) === 'c-mid').length;
    $('#fBadges').innerHTML = `<span class="badge">${items.length} بند</span><span class="badge">إجمالي العدد ${total}</span>` +
      (mid ? `<span class="badge warn">${mid} متوسطة/صيانة</span>` : '') + (bad ? `<span class="badge bad">${bad} غير جيدة/تالفة</span>` : '') +
      (isEdited(current) ? `<span class="badge ok">آخر تعديل${S.edits[current.id].by ? ': ' + esc(S.edits[current.id].by) : ''} · ${esc(fmtTime(S.edits[current.id].t))}</span>` : '');
  }
  function rowHtml(it, idx) {
    const opts = CONDS.map(c => `<option${c.v === it.c ? ' selected' : ''}>${c.v}</option>`).join('') + (CONDS.some(c => c.v === it.c) || !it.c ? '' : `<option selected>${esc(it.c)}</option>`);
    return `<li><span class="num">${idx + 1}</span>
      <input class="name-in" value="${esc(it.n)}" aria-label="بيان الصنف">
      <div class="qty"><button type="button" data-step="1" aria-label="زيادة">+</button><input type="number" min="0" inputmode="numeric" value="${esc(it.q)}" aria-label="العدد"><button type="button" data-step="-1" aria-label="إنقاص">−</button></div>
      <select class="cond ${condCls(it.c)}" aria-label="حالة الصنف">${opts}</select>
      <button class="del" type="button" aria-label="حذف البند"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button></li>`;
  }
  /* يقرأ الجدول من الواجهة ويحفظه */
  function readRows() {
    return $$('#rows li').map(li => ({
      n: $('.name-in', li).value.trim(),
      q: $('.qty input', li).value === '' ? '' : Math.max(0, parseInt($('.qty input', li).value, 10) || 0),
      c: $('.cond', li).value
    }));
  }
  function renumber() { $$('#rows .num').forEach((n, i) => (n.textContent = i + 1)); }
  function commitRows() { setItems(current, readRows()); renderBadges(); }

  /* ─────────── صفحات A4 ─────────── */
  function pageShell(loc, part) {
    const p = document.createElement('section');
    p.className = 'page';
    p.innerHTML = `
      <div class="p-head"><img src="assets/logo.png" alt=""><div class="p-brand"><b>${HOTEL}</b><span>الجرد السنوي للعهد والمحتويات</span></div>
        <div class="p-year"><small>سنة الجرد</small><b>${S.year}</b></div></div>
      <div class="p-title">جرد محتويات (<span>${esc(locTitle(loc))}</span>) سنة ${S.year}</div>
      ${loc.room ? `<div class="p-sub">${esc(locMeta(loc))}</div>` : ''}
      ${part > 1 ? '<div class="p-sub">تابع</div>' : ''}
      <table class="p-table"><thead><tr><th style="width:46px">ت</th><th>بيان الصنف</th><th style="width:90px">العدد</th><th style="width:120px">حالة الصنف</th></tr></thead><tbody></tbody></table>
      <div class="p-extra"></div>
      <div class="p-foot"><span>الجرد السنوي · ${HOTEL}</span><span class="pg"></span><span>${CREDIT.replace('المهندس علي كبلان', '<b>المهندس علي كبلان</b>')}</span></div>`;
    return p;
  }
  const trHtml = (it, i) => `<tr><td class="n">${i}</td><td>${esc(it.n)}</td><td class="c">${esc(it.q)}</td><td class="c${condCls(it.c) === 'c-bad' ? ' bad' : ''}">${esc(it.c)}</td></tr>`;
  const blankTr = i => `<tr><td class="n">${i}</td><td></td><td></td><td></td></tr>`;
  function signHtml(loc, items, notes) {
    const total = items.reduce((a, i) => a + (+i.q || 0), 0);
    return `<div class="p-sum"><span>عدد البنود: <b>${items.length}</b></span><span>إجمالي العدد: <b>${total}</b></span></div>` +
      (notes ? `<div class="p-notes"><b>ملاحظات اللجنة: </b>${esc(notes)}</div>` : '') +
      `<div class="p-sign">${S.committee.filter(m => m.name.trim()).map(m => `<div><em>${esc(m.role)} \\</em><b>${esc(m.name)}</b><i></i><em>التوقيع</em><i></i></div>`).join('')}</div>`;
  }
  const overflow = p => p.scrollHeight > p.clientHeight + 1;

  /* يبني صفحات نموذج واحد داخل الحاوية مع ترقيم تلقائي */
  function buildPages(loc, host) {
    const items = getItems(loc).filter(i => i.n), notes = getNotes(loc);
    const pages = [];
    let part = 1, p = pageShell(loc, part);
    host.appendChild(p); pages.push(p);
    let tb = $('tbody', p);
    items.forEach((it, idx) => {
      tb.insertAdjacentHTML('beforeend', trHtml(it, idx + 1));
      if (overflow(p) && tb.rows.length > 1) {
        tb.lastElementChild.remove();
        p = pageShell(loc, ++part); host.appendChild(p); pages.push(p); tb = $('tbody', p);
        tb.insertAdjacentHTML('beforeend', trHtml(it, idx + 1));
      }
    });
    $('.p-extra', p).innerHTML = signHtml(loc, items, notes);
    // إن لم يتسع التوقيع: انقل آخر الأسطر مع التوقيع لصفحة جديدة
    if (overflow(p)) {
      $('.p-extra', p).innerHTML = '';
      const np = pageShell(loc, ++part); host.appendChild(np); pages.push(np);
      const ntb = $('tbody', np);
      $('.p-extra', np).innerHTML = signHtml(loc, items, notes);
      let moves = 0;
      while (tb.rows.length > 1 && moves < 4) { ntb.prepend(tb.lastElementChild); moves++; if (overflow(np)) { tb.append(ntb.firstElementChild); break; } }
      if (!ntb.rows.length) $('table', np).remove();
      p = np; tb = ntb;
    }
    // أسطر فارغة للكتابة اليدوية
    if (S.blank && tb.rows.length) {
      let n = items.length;
      for (let k = 0; k < 12; k++) {
        tb.insertAdjacentHTML('beforeend', blankTr(++n));
        if (overflow(p)) { tb.lastElementChild.remove(); break; }
      }
    }
    if (!items.length && !S.blank) $('tbody', pages[0]).innerHTML = '<tr><td colspan="4" class="c">لا توجد بنود</td></tr>';
    pages.forEach((pg, i) => ($('.pg', pg).textContent = pages.length > 1 ? `صفحة ${i + 1} من ${pages.length}` : ''));
    return pages;
  }
  async function renderPrint(locs) {
    await document.fonts.ready;
    const host = $('#printArea');
    host.innerHTML = '';
    let pages = [];
    for (const l of locs) pages = pages.concat(buildPages(l, host));
    await Promise.all($$('img', host).map(img => img.complete ? 0 : new Promise(r => { img.onload = img.onerror = r; })));
    return pages;
  }

  /* ─────────── المعاينة والطباعة ─────────── */
  async function preview() {
    commitRows();
    const pages = await renderPrint([current]);
    const host = $('#previewHost');
    host.innerHTML = '';
    const scale = Math.min(1, (window.innerWidth - 24) / 794);
    pages.forEach(p => {
      const wrap = document.createElement('div');
      wrap.style.cssText = `width:${794 * scale}px;height:${1123 * scale}px`;
      const c = p.cloneNode(true);
      c.style.transform = `scale(${scale})`; c.style.transformOrigin = 'top right';
      wrap.appendChild(c); host.appendChild(wrap);
    });
    $('#previewModal').hidden = false;
  }
  async function printNow(locs) {
    if (current) commitRows();
    await renderPrint(locs || [current]);
    window.print();
  }

  /* ─────────── تحميل المكتبات عند الحاجة ─────────── */
  const loaded = {};
  const loadScript = src => loaded[src] || (loaded[src] = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { delete loaded[src]; rej(new Error('load ' + src)); };
    document.head.appendChild(s);
  }));

  /* ─────────── PDF ─────────── */
  async function makePdf(locs) {
    busy('جاري إنشاء ملف PDF…');
    try {
      await Promise.all([loadScript('vendor/html2canvas.min.js'), loadScript('vendor/jspdf.umd.min.js')]);
      const pages = await renderPrint(locs);
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4', compress: true });
      for (let i = 0; i < pages.length; i++) {
        busy(`جاري إنشاء ملف PDF… (${i + 1}/${pages.length})`);
        const canvas = await window.html2canvas(pages[i], { scale: pages.length > 20 ? 1.4 : 2, backgroundColor: '#ffffff', useCORS: true, logging: false, windowWidth: 794, scrollX: 0, scrollY: 0 });
        if (i) pdf.addPage();
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
      }
      pdf.setProperties({ title: fileBase(locs), author: 'الجرد السنوي — ' + HOTEL, creator: CREDIT });
      return pdf.output('blob');
    } finally { busy(false); }
  }

  /* ─────────── Word ─────────── */
  let logoBuf = null;
  async function makeDocx(locs) {
    busy('جاري إنشاء ملف Word…');
    try {
      await loadScript('vendor/docx.min.js');
      if (!logoBuf) logoBuf = await (await fetch('assets/logo.png')).arrayBuffer();
      const D = window.docx;
      const F = 'Arial';
      const GOLD = 'C99A2E', DARK = '5A400C';
      const run = (text, o = {}) => new D.TextRun({ text: String(text ?? ''), font: F, rightToLeft: true, size: o.size || 24, bold: !!o.bold, color: o.color });
      const para = (children, o = {}) => new D.Paragraph({ bidirectional: true, alignment: o.align, spacing: { before: o.before || 0, after: o.after || 0 }, children: Array.isArray(children) ? children : [children], border: o.border });
      const B = c => ({ style: D.BorderStyle.SINGLE, size: 6, color: c || '8A6414' });
      const borders = { top: B(), bottom: B(), left: B(), right: B() };
      const NB = { style: D.BorderStyle.NONE, size: 0, color: 'FFFFFF' };
      const noBorders = { top: NB, bottom: NB, left: NB, right: NB, insideHorizontal: NB, insideVertical: NB };
      const W = [700, 5300, 1300, 2000];
      const cell = (text, i, o = {}) => new D.TableCell({
        width: { size: W[i], type: D.WidthType.DXA }, borders, verticalAlign: D.VerticalAlign.CENTER,
        shading: o.fill ? { type: D.ShadingType.CLEAR, color: 'auto', fill: o.fill } : undefined,
        margins: { top: 40, bottom: 40, left: 90, right: 90 },
        children: [para(run(text, { bold: o.bold, size: o.size || 24, color: o.color }), { align: i === 1 && !o.head ? undefined : D.AlignmentType.CENTER })]
      });
      const header = new D.Header({
        children: [
          para([new D.ImageRun({ type: 'png', data: logoBuf, transformation: { width: 46, height: 40 } })], { align: D.AlignmentType.CENTER }),
          para(run(HOTEL, { bold: true, size: 30, color: DARK }), { align: D.AlignmentType.CENTER }),
          para(run('الجرد السنوي للعهد والمحتويات', { size: 18, color: '7D6A45' }), { align: D.AlignmentType.CENTER, after: 80, border: { bottom: { style: D.BorderStyle.SINGLE, size: 12, color: GOLD, space: 4 } } })
        ]
      });
      const footer = new D.Footer({
        children: [para([
          run(`الجرد السنوي · ${HOTEL}   |   ${CREDIT}   |   صفحة `, { size: 16, color: '8A7A58' }),
          new D.TextRun({ children: [D.PageNumber.CURRENT], font: F, size: 16, color: '8A7A58' })
        ], { align: D.AlignmentType.CENTER, border: { top: { style: D.BorderStyle.SINGLE, size: 4, color: 'E2D2A6', space: 4 } } })]
      });
      const sections = locs.map(loc => {
        const items = getItems(loc).filter(i => i.n), notes = getNotes(loc);
        const rows = [new D.TableRow({ tableHeader: true, children: ['ت', 'بيان الصنف', 'العدد', 'حالة الصنف'].map((h, i) => cell(h, i, { bold: true, fill: 'F3E6C4', head: true, color: '3D2B06' })) })];
        items.forEach((it, i) => rows.push(new D.TableRow({ cantSplit: true, children: [cell(i + 1, 0, { color: '6B5A3A' }), cell(it.n, 1), cell(it.q, 2), cell(it.c, 3, { color: condCls(it.c) === 'c-bad' ? 'A3341F' : undefined, bold: condCls(it.c) === 'c-bad' })] })));
        if (S.blank) for (let k = 1; k <= 4; k++) rows.push(new D.TableRow({ children: [cell(items.length + k, 0, { color: '6B5A3A' }), cell('', 1), cell('', 2), cell('', 3)] }));
        const total = items.reduce((a, i) => a + (+i.q || 0), 0);
        const members = S.committee.filter(m => m.name.trim());
        const signRows = members.map(m => new D.TableRow({
          children: [
            new D.TableCell({ width: { size: 5200, type: D.WidthType.DXA }, borders: noBorders, children: [para([run(`${m.role} \\ `, { color: '7D6A45' }), run(m.name, { bold: true })], { before: 120 })] }),
            new D.TableCell({ width: { size: 4100, type: D.WidthType.DXA }, borders: noBorders, children: [para(run('التوقيع \\ ..................................', { color: '7D6A45' }), { before: 120 })] })
          ]
        }));
        const children = [
          para([run('جرد محتويات (   ', { bold: true, size: 30 }), run(locTitle(loc), { bold: true, size: 30, color: DARK }), run(`   )  سنة ${S.year}`, { bold: true, size: 30 })], { align: D.AlignmentType.CENTER, before: 120, after: loc.room ? 40 : 160 })
        ];
        if (loc.room) children.push(para(run(locMeta(loc), { size: 20, color: '6B5A3A' }), { align: D.AlignmentType.CENTER, after: 160 }));
        children.push(
          new D.Table({ visuallyRightToLeft: true, width: { size: 9300, type: D.WidthType.DXA }, columnWidths: W, layout: D.TableLayoutType.FIXED, alignment: D.AlignmentType.CENTER, rows }),
          para([run('عدد البنود: ', { size: 22 }), run(items.length, { bold: true, size: 22 }), run('        إجمالي العدد: ', { size: 22 }), run(total, { bold: true, size: 22 })], { align: D.AlignmentType.CENTER, before: 160, after: 80 })
        );
        if (notes) children.push(para([run('ملاحظات اللجنة: ', { bold: true, color: DARK }), run(notes)], { before: 80, after: 80 }));
        if (signRows.length) children.push(new D.Table({ visuallyRightToLeft: true, width: { size: 9300, type: D.WidthType.DXA }, columnWidths: [5200, 4100], borders: noBorders, rows: signRows }));
        return {
          properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1300, bottom: 900, left: 1000, right: 1000, header: 400, footer: 400 } } },
          headers: { default: header }, footers: { default: footer }, children
        };
      });
      const doc = new D.Document({
        creator: CREDIT, title: fileBase(locs), description: 'الجرد السنوي — ' + HOTEL,
        styles: { default: { document: { run: { font: F, rightToLeft: true } } } },
        sections
      });
      return await D.Packer.toBlob(doc);
    } finally { busy(false); }
  }

  /* ─────────── التصدير والمشاركة ─────────── */
  function fileBase(locs) {
    if (locs.length === 1) return `جرد ${locTitle(locs[0])} - ${HOTEL} - ${S.year}`;
    return `الجرد السنوي - ${HOTEL} - ${S.year}`;
  }
  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  async function exportAs(kind, locs) {
    try {
      const blob = kind === 'pdf' ? await makePdf(locs) : await makeDocx(locs);
      const name = fileBase(locs) + (kind === 'pdf' ? '.pdf' : '.docx');
      download(blob, name);
      toast(`تم تنزيل الملف: ${name}`);
      return { blob, name };
    } catch (e) { console.error(e); toast('تعذّر إنشاء الملف — حاول مجدداً'); }
  }
  function textSummary(loc) {
    const items = getItems(loc).filter(i => i.n);
    const lines = items.map((i, k) => `${k + 1}- ${i.n}: ${i.q === '' ? '—' : i.q} (${i.c})`);
    return `*جرد محتويات (${locTitle(loc)}) سنة ${S.year}*\n${HOTEL}\n\n${lines.join('\n')}\n\nعدد البنود: ${items.length}` + (getNotes(loc) ? `\nملاحظات: ${getNotes(loc)}` : '') + `\n\n— الجرد السنوي · ${HOTEL}`;
  }
  async function shareFile(kind) {
    commitRows();
    let blob;
    try { blob = kind === 'pdf' ? await makePdf([current]) : await makeDocx([current]); } catch (e) { console.error(e); toast('تعذّر إنشاء الملف'); return; }
    const name = fileBase([current]) + (kind === 'pdf' ? '.pdf' : '.docx');
    const file = new File([blob], name, { type: kind === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name, text: `جرد ${locTitle(current)} — ${HOTEL} ${S.year}` }); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    // الحاسوب: تنزيل الملف ثم فتح واتساب لإرفاقه
    download(blob, name);
    toast('تم تنزيل الملف — أرفقه في محادثة واتساب التي ستُفتح الآن');
    setTimeout(() => window.open('https://wa.me/?text=' + encodeURIComponent(`مرفق نموذج جرد ${locTitle(current)} — ${HOTEL} ${S.year}`), '_blank'), 900);
  }
  function shareMenu() {
    pick('مشاركة على واتساب', `<div class="pick-list">
      <button data-share="pdf"><b>ملف PDF</b><small>جاهز للطباعة — الأنسب للإرسال</small></button>
      <button data-share="word"><b>ملف Word</b><small>قابل للتعديل لاحقاً</small></button>
      <button data-share="text"><b>رسالة نصية</b><small>قائمة البنود كنص داخل المحادثة</small></button></div>`, el => {
      el.addEventListener('click', e => {
        const b = e.target.closest('[data-share]'); if (!b) return;
        closePick();
        const k = b.dataset.share;
        if (k === 'text') { commitRows(); window.open('https://wa.me/?text=' + encodeURIComponent(textSummary(current)), '_blank'); }
        else shareFile(k);
      });
    });
  }

  /* ─────────── نوافذ ورسائل ─────────── */
  let toastT;
  function toast(msg, undo) {
    const t = $('#toast');
    t.innerHTML = esc(msg) + (undo ? ' <button class="btn ghost sm" style="height:30px;margin-inline-start:8px">تراجع</button>' : '');
    t.hidden = false;
    if (undo) $('button', t).onclick = () => { undo(); t.hidden = true; };
    clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), undo ? 5000 : 3200);
  }
  function busy(msg) { $('#busy').hidden = !msg; if (msg) $('#busyText').textContent = msg; }
  function pick(title, html, bind) {
    $('#pickTitle').textContent = title;
    $('#pickBody').innerHTML = html;
    $('#pickModal').hidden = false;
    bind && bind($('#pickBody'));
  }
  const closePick = () => ($('#pickModal').hidden = true);

  /* ─────────── الإعدادات ─────────── */
  function renderSettings() {
    $('#yearChip').textContent = 'جرد ' + S.year;
    $('#sYear').value = S.year;
    $('#sBlank').checked = !!S.blank;
    $('#meName').value = me.name; $('#mePin').value = me.pin;
    setStatus(Sync.state || 'init');
    $('#committee').innerHTML = S.committee.map((m, i) => `<li data-i="${i}"><input class="m-role" value="${esc(m.role)}" placeholder="الصفة"><input class="m-name" value="${esc(m.name)}" placeholder="الاسم"><button class="del" aria-label="حذف"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></li>`).join('');
  }
  function readCommittee() {
    S.committee = $$('#committee li').map(li => ({ role: $('.m-role', li).value.trim(), name: $('.m-name', li).value.trim() }));
    touch('settings');
  }
  function bulkLocs() {
    const scope = $('#bulkScope').value;
    if (scope === 'rooms') return allRooms();
    if (scope === 'all') return allFacilities().concat(allRooms());
    return allFacilities();
  }

  /* ─────────── الأحداث ─────────── */
  function bind() {
    window.addEventListener('hashchange', route);
    $('#backBtn').onclick = () => (history.length > 1 ? history.back() : go('/'));
    $('#homeLink').onclick = () => go('/');
    $('#settingsBtn').onclick = () => go('/settings');
    $('#yearChip').onclick = () => go('/settings');
    $('#syncBtn').onclick = () => syncNow(true);
    $('#syncNowBtn').onclick = () => syncNow(true);
    $('#saveCommittee').onclick = () => { readCommittee(); syncNow(true); };
    $('#meName').addEventListener('input', () => { me.name = $('#meName').value.trim(); saveMe(); });
    $('#mePin').addEventListener('change', () => { me.pin = $('#mePin').value.trim(); saveMe(); Sync.mode = 'on'; Sync.loaded = false; pull(); });

    // الرئيسية
    $('#q').addEventListener('input', renderHome);
    $('#tabs').addEventListener('click', e => { const t = e.target.closest('[data-tab]'); if (t) { homeTab = t.dataset.tab; $('#q').value = ''; renderHome(); } });
    $('#homeBody').addEventListener('click', e => {
      const o = e.target.closest('[data-open]'); if (o) return go('/loc/' + o.dataset.open);
      const f = e.target.closest('[data-floor]'); if (f) { floorSel = +f.dataset.floor; renderHome(); return; }
      if (e.target.closest('[data-act="newLoc"]')) newLocation();
    });

    // الجدول
    const rows = $('#rows');
    rows.addEventListener('input', e => {
      if (e.target.classList.contains('cond')) e.target.className = 'cond ' + condCls(e.target.value);
      commitRows();
    });
    rows.addEventListener('change', commitRows);
    rows.addEventListener('click', e => {
      const st = e.target.closest('[data-step]');
      if (st) {
        const inp = $('input', st.parentElement);
        inp.value = Math.max(0, (parseInt(inp.value, 10) || 0) + +st.dataset.step);
        commitRows(); return;
      }
      const d = e.target.closest('.del');
      if (d) {
        const li = d.closest('li'), idx = $$('#rows li').indexOf(li);
        const before = readRows(), removed = before[idx];
        li.remove(); commitRows();
        $('#emptyRows').hidden = $$('#rows li').length > 0;
        renumber();
        toast(`تم حذف: ${removed.n || 'بند'}`, () => { setItems(current, before); renderForm(); });
      }
    });
    $('#addForm').addEventListener('submit', e => {
      e.preventDefault();
      const n = $('#newName').value.trim(); if (!n) return;
      const q = $('#newQty').value === '' ? '' : Math.max(0, parseInt($('#newQty').value, 10) || 0);
      const items = readRows();
      const ex = items.findIndex(i => norm(i.n) === norm(n));
      if (ex >= 0 && !confirm(`البند «${items[ex].n}» موجود مسبقاً. هل تريد إضافته كسطر جديد؟`)) return;
      items.push({ n, q, c: 'جيدة' });
      setItems(current, items);
      rows.insertAdjacentHTML('beforeend', rowHtml(items[items.length - 1], items.length - 1));
      rows.lastElementChild.classList.add('flash');
      rows.lastElementChild.scrollIntoView({ behavior: 'smooth', block: 'center' });
      $('#emptyRows').hidden = true;
      renderBadges();
      $('#newName').value = ''; $('#newQty').value = 1; $('#newName').focus();
    });
    $('#notes').addEventListener('input', () => {
      S.edits[current.id] = Object.assign(S.edits[current.id] || { items: readRows() }, { notes: $('#notes').value, t: Date.now(), by: me.name || '' });
      touchLoc(current.id);
    });

    // الأدوات
    document.addEventListener('click', e => {
      const a = e.target.closest('[data-act]'); if (!a) return;
      const act = a.dataset.act;
      if (act === 'pdf') { commitRows(); exportAs('pdf', [current]); }
      else if (act === 'word') { commitRows(); exportAs('word', [current]); }
      else if (act === 'share') shareMenu();
      else if (act === 'print') { $('#previewModal').hidden = true; printNow(); }
      else if (act === 'preview') preview();
      else if (act === 'saveNow') syncNow(true);
      else if (act === 'allGood') { const it = readRows().map(i => ({ ...i, c: 'جيدة' })); setItems(current, it); renderForm(); toast('تم ضبط كل البنود على «جيدة»'); }
      else if (act === 'reset') {
        if (!confirm('استعادة النموذج الأصلي ستحذف تعديلاتك على هذا القسم. متابعة؟')) return;
        const prev = S.edits[current.id]; delete S.edits[current.id]; touchLoc(current.id); renderForm();
        toast('تمت الاستعادة', () => { S.edits[current.id] = prev; touchLoc(current.id); renderForm(); });
      } else if (act === 'applyType') applyToType();
      else if (act === 'copyFrom') copyFrom();
      else if (act === 'deleteLoc') {
        if (!confirm(`حذف القسم «${current.name}» نهائياً؟`)) return;
        S.custom = S.custom.filter(c => c.id !== current.id); delete S.edits[current.id]; touch('custom'); touchLoc(current.id); go('/');
      }
    });
    $$('[data-close]').forEach(b => (b.onclick = () => { b.closest('.modal').hidden = true; }));
    $('#pickModal').addEventListener('click', e => { if (e.target.id === 'pickModal') closePick(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') { closePick(); $('#previewModal').hidden = true; } });

    // الإعدادات
    $('#sYear').addEventListener('input', () => { const y = parseInt($('#sYear').value, 10); if (y > 2000 && y < 2200) { S.year = y; touch('settings'); $('#yearChip').textContent = 'جرد ' + y; } });
    $('#sBlank').addEventListener('change', () => { S.blank = $('#sBlank').checked; touch('settings'); });
    $('#committee').addEventListener('input', readCommittee);
    $('#committee').addEventListener('click', e => { const d = e.target.closest('.del'); if (d) { d.closest('li').remove(); readCommittee(); } });
    $('#addMember').onclick = () => { S.committee.push({ role: 'عضو', name: '' }); touch('settings'); renderSettings(); $$('#committee .m-name').pop().focus(); };
    $('#bulkWord').onclick = () => exportAs('word', bulkLocs());
    $('#bulkPdf').onclick = () => exportAs('pdf', bulkLocs());
    $('#backupBtn').onclick = () => download(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }), `نسخة احتياطية - الجرد السنوي ${S.year}.json`);
    $('#restoreFile').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const d = JSON.parse(await f.text());
        if (d.v !== 1 || !d.edits) throw new Error('bad');
        if (!confirm('سيتم استبدال البيانات الحالية بالنسخة المستوردة. متابعة؟')) return;
        const oldIds = Object.keys(S.edits), keep = { rev: S.rev };
        S = Object.assign(defaults(), d, { ft: {}, dirty: [], rev: keep.rev });
        ['settings', 'custom', 'typeTpl'].concat([...new Set(oldIds.concat(Object.keys(S.edits)))].map(id => 'e:' + id)).forEach(touch);
        renderSettings(); toast('تم استيراد النسخة الاحتياطية');
      } catch (err) { toast('الملف غير صالح'); }
      e.target.value = '';
    };
    $('#wipeBtn').onclick = () => {
      if (!confirm('مسح كل التعديلات والأقسام المضافة والعودة للنماذج الأصلية؟ (يُطبَّق على جميع أعضاء الفريق)')) return;
      const oldIds = Object.keys(S.edits), rev = S.rev;
      S = Object.assign(defaults(), { rev });
      ['settings', 'custom', 'typeTpl'].concat(oldIds.map(id => 'e:' + id)).forEach(touch);
      renderSettings(); toast('تم المسح');
    };
    window.addEventListener('afterprint', () => { $('#printArea').innerHTML = ''; });
  }

  function newLocation() {
    pick('إضافة قسم جديد', `
      <label><span>اسم القسم</span><input id="nlName" placeholder="مثال: المغسلة"></label>
      <label><span>المجموعة</span><select id="nlGroup">${GROUPS.map(g => `<option value="${g.id}">${g.name}</option>`).join('')}</select></label>
      <div class="pick-acts"><button class="btn gold sm" id="nlOk">إضافة</button></div>`, el => {
      $('#nlName', el).focus();
      $('#nlOk', el).onclick = () => {
        const name = $('#nlName', el).value.trim(); if (!name) return $('#nlName', el).focus();
        const id = 'c-' + Date.now().toString(36);
        S.custom.push({ id, name, group: $('#nlGroup', el).value });
        S.edits[id] = { items: [], t: Date.now(), by: me.name || '' };
        touch('custom'); touchLoc(id); closePick(); go('/loc/' + id);
      };
    });
  }
  function applyToType() {
    const t = current.room.type;
    const others = allRooms().filter(l => l.room.type === t && l.id !== current.id);
    if (!confirm(`سيتم اعتماد قائمة هذه الغرفة لكل غرف «${t}» (${others.length} غرفة أخرى)، وستُستبدل أي تعديلات سابقة عليها. متابعة؟`)) return;
    const items = readRows();
    S.typeTpl[t] = clone(items);
    touch('typeTpl');
    others.forEach(l => { if (S.edits[l.id]) { delete S.edits[l.id]; touchLoc(l.id); } });
    setItems(current, items);
    toast(`تم التطبيق على ${others.length} غرفة`);
  }
  function copyFrom() {
    const list = allFacilities().concat(allRooms().filter(isEdited)).filter(l => l.id !== current.id);
    pick('نسخ بنود من قسم آخر', `<div class="pick-list">${list.map(l => `<button data-src="${l.id}">${esc(locTitle(l))}<small>${getItems(l).length} بند</small></button>`).join('')}</div>`, el => {
      el.addEventListener('click', e => {
        const b = e.target.closest('[data-src]'); if (!b) return;
        const src = getItems(findLoc(b.dataset.src));
        const items = readRows();
        const have = new Set(items.map(i => norm(i.n)));
        const add = src.filter(i => !have.has(norm(i.n))).map(i => ({ ...i }));
        setItems(current, items.concat(add));
        closePick(); renderForm();
        toast(`أُضيف ${add.length} بند`);
      });
    });
  }

  /* ─────────── البدء ─────────── */
  async function init() {
    try {
      SEED = await (await fetch('data/seed.json', { cache: 'no-cache' })).json();
    } catch (e) {
      document.body.insertAdjacentHTML('afterbegin', '<p class="empty">تعذّر تحميل البيانات. افتح التطبيق من الرابط المنشور.</p>');
      return;
    }
    S = load();
    bind();
    route();
    // طلب تخزين دائم كي لا يمسح المتصفح البيانات تلقائياً
    try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) { /* ignore */ }
    // حفظ أخير عند إغلاق الصفحة أو الانتقال لتطبيق آخر
    const flush = () => { save(); flushRemote(); };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
    if (!storageWorks()) $('#storageWarn').hidden = false;
    startSync();
  }
  init();
})();
