/* admin.js — لوحة تحكم تعليم الطفل العربي (صفحة مستقلة عن المنصة) */
(function () {
  'use strict';
  const DB = TA_DB, esc = DB.esc;
  const root = document.getElementById('root');
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const TYPES = { choice: 'اختيار من متعدد', order: 'ترتيب / تكوين', match: 'توصيل', story: 'قصة', custom: 'نشاط جاهز (مجلد)' };
  const catName = id => (CATEGORIES.find(c => c.id === id) || { title: id }).title;
  const clone = o => JSON.parse(JSON.stringify(o));
  const fmt = ts => ts ? new Date(ts).toLocaleString('ar-EG') : '—';

  let acts = [];           // نسخة العمل من الأنشطة
  let view = 'home';
  let cur = null, isNew = false;   // النشاط قيد التعديل
  let filter = { q: '', cat: '' };

  function toast(t, bad) {
    const el = $('#toast'); el.textContent = t; el.className = 'toast show' + (bad ? ' bad' : '');
    clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 3200);
  }
  /* تنبيه «تغييرات غير منشورة» — يظهر أعلى كل الصفحات حتى تضغط «انشر الآن» */
  const isDirty = () => Object.keys(DB.dirtyKeys()).length > 0;
  const setDirty = v => { if (v) DB.markDirty('activities'); else DB.clearDirty(); };
  const clearKey = k => { const o = DB.dirtyKeys(); delete o[k]; DB.clearDirty(); Object.keys(o).forEach(x => DB.markDirty(x)); };
  const persistList = (key, list) => { DB.setWorkingList(key, list); DB.markDirty(key); refreshBanner(); };
  function refreshBanner() {
    const b = $('#banner'); if (!b) return;
    b.innerHTML = isDirty() ? `<div class="banner"><span>⚠️ لديك تغييرات <b>لم تُنشر بعد</b> (لن يراها الطلاب قبل النشر)</span><button class="btn sm ok" id="bn-pub">🚀 انشر الآن</button></div>` : '';
    const bt = $('#bn-pub'); if (bt) bt.onclick = () => publish();
  }
  const persist = () => { DB.setWorking(acts); setDirty(true); refreshBanner(); };

  async function loadActs() {
    const w = DB.getWorking(); if (w) { acts = w; return; }
    try {
      const r = await fetch('../content/activities.json', { cache: 'no-store' });
      if (r.ok) { const j = await r.json(); if (Array.isArray(j) && j.length) { acts = j; return; } }
    } catch (e) { }
    acts = clone(ACTIVITIES);
  }

  /* ================= الدخول والإعداد ================= */
  const logoImg = '<img src="../images/logo_arb_child.png" alt="" onerror="this.style.display=\'none\'">';

  function setupScreen() {
    root.innerHTML = `<div class="gate"><div class="gate-card">
      <div class="gate-logo">${logoImg}<span>تعليم الطفل العربي</span></div>
      <h1>إنشاء حساب الإدارة</h1><p>هذه أول مرة تفتح فيها لوحة التحكم. أنشئ حساب المدير.</p>
      <div class="note">الحساب يُحفظ في هذا المتصفح. الحماية الحقيقية للنشر على GitHub تعتمد على رمز الوصول (Token) في صفحة الإعدادات.</div>
      <form id="f"><label class="fld"><span>اسم المستخدم</span><input id="u" autocomplete="username" required></label>
      <label class="fld"><span>كلمة المرور (٨ أحرف على الأقل)</span><input id="p" type="password" autocomplete="new-password" required></label>
      <label class="fld"><span>تأكيد كلمة المرور</span><input id="p2" type="password" autocomplete="new-password" required></label>
      <div class="msg err" id="m"></div><button class="btn" style="width:100%;justify-content:center">إنشاء الحساب</button></form></div></div>`;
    $('#f').onsubmit = async e => {
      e.preventDefault();
      if ($('#p').value !== $('#p2').value) return $('#m').textContent = 'كلمتا المرور غير متطابقتين';
      const r = await DB.adminCreate($('#u').value, $('#p').value);
      if (!r.ok) return $('#m').textContent = r.error;
      shell();
    };
  }

  function loginScreen() {
    root.innerHTML = `<div class="gate"><div class="gate-card">
      <div class="gate-logo">${logoImg}<span>تعليم الطفل العربي</span></div>
      <h1>لوحة التحكم</h1><p>سجّل الدخول لإدارة المنصة</p>
      <form id="f"><label class="fld"><span>اسم المستخدم</span><input id="u" autocomplete="username" required></label>
      <label class="fld"><span>كلمة المرور</span><input id="p" type="password" autocomplete="current-password" required></label>
      <div class="msg err" id="m"></div><button class="btn" style="width:100%;justify-content:center">دخول</button></form></div></div>`;
    $('#f').onsubmit = async e => {
      e.preventDefault();
      const r = await DB.adminLogin($('#u').value, $('#p').value);
      if (!r.ok) return $('#m').textContent = r.error;
      shell();
    };
  }

  /* ================= الهيكل ================= */
  const NAV = [['home', '🏠', 'نظرة عامة'], ['acts', '🎮', 'الأنشطة'], ['posters', '🖼️', 'البوسترات'], ['tools', '📚', 'الأدوات والكتب'], ['videos', '🎬', 'الفيديوهات'], ['library', '🗃️', 'مكتبة الصور والأصوات'], ['students', '🧒', 'الطلاب'], ['resets', '🔑', 'طلبات كلمة المرور'], ['files', '🗂️', 'ملفات عامة'], ['settings', '⚙️', 'الإعدادات والنشر']];
  const pending = () => DB.resets().filter(r => r.status === 'pending').length;

  function shell() {
    const s = DB.adminSession();
    root.innerHTML = `<div class="app"><aside class="side">
      <div class="logo">${logoImg}<span>لوحة التحكم</span></div>
      ${NAV.map(([k, i, t]) => `<button data-v="${k}">${i} ${t}${k === 'resets' ? '<span class="badge hidden" id="bdg"></span>' : ''}</button>`).join('')}
      <div class="sp"></div>
      <div class="who">👤 ${esc(s.user)}</div>
      <button id="out">🚪 تسجيل الخروج</button></aside>
      <div class="main-col"><div id="banner"></div><main class="main" id="main"></main></div></div>`;
    $$('.side [data-v]').forEach(b => b.onclick = () => go(b.dataset.v));
    $('#out').onclick = () => { DB.adminLogout(); start(); };
    go(view);
  }

  function go(v) {
    view = v; if (v !== 'editor') { /* keep cur only for editor */ }
    $$('.side [data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === (v === 'editor' || v === 'upload' ? 'acts' : v)));
    const n = pending(), bd = $('#bdg'); if (bd) { bd.textContent = n; bd.classList.toggle('hidden', !n); }
    const main = $('#main');
    Object.assign({ home: viewHome, acts: viewActs, editor: viewEditor, upload: viewUpload, students: viewStudents, resets: viewResets, files: viewFiles, settings: viewSettings }, ADMX.views)[v](main);
    refreshBanner();
    window.scrollTo(0, 0);
  }
  window.addEventListener('storage', () => { if (DB.adminSession() && ['home', 'students', 'resets'].includes(view)) go(view); });

  /* ================= نظرة عامة ================= */
  function viewHome(m) {
    const gh = DB.ghGet();
    const max = Math.max(1, ...CATEGORIES.map(c => acts.filter(a => a.cat === c.id).length));
    m.innerHTML = `<h1>نظرة عامة</h1><p class="sub">ملخص سريع لحالة المنصة</p>
      <div class="grid4">
        <div class="stat"><b>${acts.length}</b><span>🎮 نشاط</span></div>
        <div class="stat"><b>${DB.students().length}</b><span>🧒 طالب مسجّل</span></div>
        <div class="stat"><b>${pending()}</b><span>🔑 طلب كلمة مرور جديد</span></div>
        <div class="stat"><b style="font-size:1.1rem">${gh.lastPublish ? fmt(gh.lastPublish) : 'لم يُنشر بعد'}</b><span>🚀 آخر نشر على GitHub</span></div>
      </div>
      <div class="card"><h2>الأنشطة حسب المجال</h2><div class="bars">${CATEGORIES.map(c => { const n = acts.filter(a => a.cat === c.id).length; return `<div class="row"><span>${c.icon} ${c.title}</span><div class="bar"><i style="width:${n / max * 100}%;background:${c.color}"></i></div><b>${n}</b></div>`; }).join('')}</div></div>
      <div class="toolbar"><button class="btn" id="n1">➕ نشاط جديد</button><button class="btn alt" id="n2">🔑 فتح طلبات كلمة المرور</button><button class="btn alt" id="n3">🚀 النشر على GitHub</button></div>`;
    $('#n1', m).onclick = () => newAct(); $('#n2', m).onclick = () => go('resets'); $('#n3', m).onclick = () => go('settings');
  }

  /* ================= قائمة الأنشطة ================= */
  function viewActs(m) {
    const list = acts.filter(a => (!filter.cat || a.cat === filter.cat) && (!filter.q || (a.title + a.desc).includes(filter.q)));
    m.innerHTML = `<h1>إدارة الأنشطة</h1><p class="sub">أضف أنشطة جديدة أو عدّل أو احذف. التغييرات تُحفظ كمسودة هنا، ثم اضغط «نشر» لتظهر للجميع على الموقع.</p>
      <div class="toolbar">
        <button class="btn" id="add">➕ نشاط جديد</button>
        <button class="btn" id="upl" style="background:#F59E0B">📁 رفع نشاط جاهز (مجلد)</button>
        <input id="q" placeholder="🔎 بحث..." value="${esc(filter.q)}" style="width:180px">
        <select id="cat" style="width:180px"><option value="">كل المجالات</option>${CATEGORIES.map(c => `<option value="${c.id}" ${filter.cat === c.id ? 'selected' : ''}>${c.title}</option>`).join('')}</select>
        <span class="grow"></span>
        <button class="btn alt" id="exp">⬇ تنزيل الأنشطة (JSON)</button>
        <label class="btn alt" style="margin:0">⬆ رفع / استيراد JSON<input id="imp" type="file" accept=".json,application/json" class="hidden"></label>
        <button class="btn ok" id="pub">🚀 نشر على GitHub</button>
        <button class="btn alt" id="rst">↩ استرجاع الأصل</button>
      </div>
      <div class="table-wrap"><table><thead><tr><th>النشاط</th><th>المجال</th><th>النوع</th><th>العمر</th><th>الإجراءات</th></tr></thead><tbody>
      ${list.length ? list.map(a => `<tr><td><b>${esc(a.icon)} ${esc(a.title)}</b><div class="hint">${esc(a.desc || '')}</div></td><td><span class="tag">${catName(a.cat)}</span></td><td>${TYPES[a.type] || a.type}</td><td>${esc(a.age || '')}</td>
        <td><div class="acts"><button class="btn sm" data-e="${esc(a.id)}">✏️ تعديل</button><a class="btn sm alt" href="../#/activity/${encodeURIComponent(a.id)}" target="_blank" style="text-decoration:none">👁 تجربة</a><button class="btn sm alt" data-c="${esc(a.id)}">⧉ نسخ</button><button class="btn sm bad" data-d="${esc(a.id)}">🗑 حذف</button></div></td></tr>`).join('') : '<tr><td colspan="5" class="empty">لا توجد أنشطة مطابقة</td></tr>'}
      </tbody></table></div>`;
    $('#add', m).onclick = () => newAct();
    $('#upl', m).onclick = () => go('upload');
    $('#q', m).oninput = e => { filter.q = e.target.value; const pos = e.target.selectionStart; viewActs(m); const q = $('#q', m); q.focus(); q.setSelectionRange(pos, pos); };
    $('#cat', m).onchange = e => { filter.cat = e.target.value; viewActs(m); };
    $$('[data-e]', m).forEach(b => b.onclick = () => { cur = clone(acts.find(a => a.id === b.dataset.e)); isNew = false; go('editor'); });
    $$('[data-c]', m).forEach(b => b.onclick = () => { const a = clone(acts.find(x => x.id === b.dataset.c)); a.id = 'act-' + DB.uid(); a.title += ' (نسخة)'; acts.push(a); persist(); toast('تم نسخ النشاط'); viewActs(m); });
    $$('[data-d]', m).forEach(b => b.onclick = () => { const a = acts.find(x => x.id === b.dataset.d); if (confirm('حذف النشاط «' + a.title + '»؟ لا يمكن التراجع بعد النشر.')) { acts = acts.filter(x => x.id !== a.id); persist(); toast('تم حذف النشاط'); viewActs(m); } });
    $('#exp', m).onclick = () => download('activities.json', JSON.stringify(acts, null, 2));
    $('#imp', m).onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const j = JSON.parse(await f.text());
        if (!Array.isArray(j) || j.some(a => !a.id || !a.title || !a.cat || !TYPES[a.type])) throw new Error('bad');
        if (!confirm('سيتم دمج ' + j.length + ' نشاط (الأنشطة بنفس المعرّف تُستبدل). متابعة؟')) return;
        j.forEach(a => { const i = acts.findIndex(x => x.id === a.id); if (i >= 0) acts[i] = a; else acts.push(a); });
        persist(); toast('تم الاستيراد'); viewActs(m);
      } catch (err) { toast('الملف غير صالح: يجب أن يكون JSON لقائمة أنشطة صحيحة', true); }
    };
    $('#pub', m).onclick = () => publish();
    $('#rst', m).onclick = async () => { if (confirm('سيتم التخلي عن كل تعديلاتك غير المنشورة والعودة للأنشطة الأصلية. متابعة؟')) { DB.clearWorking(); clearKey('activities'); await loadActs(); refreshBanner(); toast('تم الاسترجاع'); viewActs(m); } };
  }
  function download(name, text) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /* ================= محرر النشاط ================= */
  const blankQ = () => ({ q: '', visual: '', options: ['', ''], answer: 0 });
  function template(type) {
    const b = { id: 'act-' + DB.uid(), cat: 'arabic', icon: '⭐', title: '', age: '٥–٧ سنوات', desc: '', instruction: '', type };
    if (type === 'choice') b.items = [blankQ()];
    if (type === 'order') b.items = [{ prompt: '', visual: '', tokens: ['', ''], join: ' ' }];
    if (type === 'match') b.pairs = [{ a: '', b: '' }, { a: '', b: '' }];
    if (type === 'story') { b.pages = [{ emoji: '📖', text: '' }]; b.quiz = []; }
    if (type === 'custom') b.path = '';
    return b;
  }
  function newAct() { cur = template('choice'); isNew = true; go('editor'); }

  function setPath(o, path, v) { const k = path.split('.'); let t = o; for (let i = 0; i < k.length - 1; i++) t = t[k[i]]; t[k[k.length - 1]] = v; }
  function getPath(o, path) { let t = o; for (const k of path.split('.')) t = t[k]; return t; }

  const fld = (label, path, val, extra = '') => `<label class="fld"><span>${label}</span><input data-p="${path}" value="${esc(val)}" ${extra}></label>`;

  function choiceEd(base, list) {
    return list.map((q, i) => `<div class="sub-card"><div class="sub-h"><b>سؤال ${i + 1}</b><button type="button" class="btn sm bad" data-act="delq" data-base="${base}" data-i="${i}">🗑</button></div>
      <div class="cols">${fld('نص السؤال', `${base}.${i}.q`, q.q)}${fld('الصورة / الإيموجي (اختياري)', `${base}.${i}.visual`, q.visual || '')}</div>
      <span class="hint">اختر الدائرة بجوار الإجابة الصحيحة:</span>
      ${q.options.map((o, j) => `<div class="opt-row"><input type="radio" name="${base}-${i}" ${q.answer === j ? 'checked' : ''} data-p="${base}.${i}.answer" data-num="${j}"><input data-p="${base}.${i}.options.${j}" value="${esc(o)}" placeholder="الخيار ${j + 1}"><button type="button" class="btn sm alt" data-act="delopt" data-base="${base}" data-i="${i}" data-j="${j}">✕</button></div>`).join('')}
      <button type="button" class="btn sm alt" data-act="addopt" data-base="${base}" data-i="${i}">+ خيار</button></div>`).join('')
      + `<button type="button" class="btn sm" data-act="addq" data-base="${base}">+ سؤال</button>`;
  }
  function typeEditor() {
    const a = cur;
    if (a.type === 'custom') return `<h2>النشاط الجاهز</h2><div class="note info">هذا النشاط عبارة عن مجلد (صفحة HTML) يُعرض داخل المنصة. لرفع مجلد جديد أو استبدال ملفات هذا النشاط استخدم زر «📁 رفع نشاط جاهز (مجلد)» من صفحة الأنشطة.</div>${fld('مسار الصفحة الرئيسية للنشاط (نسبي)', 'path', a.path || '', 'dir="ltr" placeholder="activities/my-activity/index.html"')}`;
    if (a.type === 'choice') return `<h2>الأسئلة</h2>${choiceEd('items', a.items)}`;
    if (a.type === 'order') return `<h2>عناصر الترتيب</h2>` + a.items.map((it, i) => `<div class="sub-card"><div class="sub-h"><b>عنصر ${i + 1}</b><button type="button" class="btn sm bad" data-act="delitem" data-i="${i}">🗑</button></div>
      <div class="cols">${fld('الطلب (مثال: كوّن اسم الصورة)', `items.${i}.prompt`, it.prompt)}${fld('الصورة / الإيموجي (اختياري)', `items.${i}.visual`, it.visual || '')}
      <label class="fld"><span>الفاصل بين العناصر</span><select data-p="items.${i}.join"><option value="" ${it.join === '' ? 'selected' : ''}>بدون فاصل (حروف كلمة)</option><option value=" " ${it.join === ' ' ? 'selected' : ''}>مسافة (كلمات / أرقام)</option><option value=" ← " ${it.join === ' ← ' ? 'selected' : ''}>سهم (خطوات)</option></select></label></div>
      <label class="fld"><span>العناصر بالترتيب الصحيح (كل عنصر في سطر)</span><textarea data-p="items.${i}.tokens" data-kind="lines">${esc(it.tokens.join('\n'))}</textarea></label>
      <button type="button" class="btn sm alt" data-act="letters" data-i="${i}">🔤 تقسيم كلمة إلى حروف</button></div>`).join('') + `<button type="button" class="btn sm" data-act="additem">+ عنصر</button>`;
    if (a.type === 'match') return `<h2>أزواج التوصيل</h2>` + a.pairs.map((p, i) => `<div class="opt-row">${`<input data-p="pairs.${i}.a" value="${esc(p.a)}" placeholder="الصورة / الإيموجي">`}<span>↔</span><input data-p="pairs.${i}.b" value="${esc(p.b)}" placeholder="الكلمة"><button type="button" class="btn sm alt" data-act="delpair" data-i="${i}">✕</button></div>`).join('') + `<button type="button" class="btn sm" data-act="addpair">+ زوج</button>`;
    if (a.type === 'story') return `<h2>صفحات القصة</h2>` + a.pages.map((p, i) => `<div class="sub-card"><div class="sub-h"><b>صفحة ${i + 1}</b><button type="button" class="btn sm bad" data-act="delpage" data-i="${i}">🗑</button></div>
      <div class="cols">${fld('الإيموجي', `pages.${i}.emoji`, p.emoji)}</div><label class="fld"><span>النص</span><textarea data-p="pages.${i}.text">${esc(p.text)}</textarea></label></div>`).join('')
      + `<button type="button" class="btn sm" data-act="addpage">+ صفحة</button><h2 style="margin-top:20px">أسئلة بعد القصة (اختياري)</h2>${choiceEd('quiz', a.quiz || [])}`;
    return '';
  }

  /* زر «من المكتبة» بجانب حقول الصور (الصورة / الإيموجي / طرف التوصيل) */
  function addPickers(root) {
    $$('input[data-p]', root).forEach(inp => {
      if (!/(\.visual|\.emoji|\.a)$/.test(inp.dataset.p) || inp.dataset.pk) return;
      inp.dataset.pk = 1;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm alt pick-btn'; b.textContent = '📚 من المكتبة';
      b.onclick = async () => { const p = await ADMX.pickImage(); if (p) { inp.value = p; setPath(cur, inp.dataset.p, p); } };
      inp.insertAdjacentElement('afterend', b);
    });
  }

  function viewEditor(m) {
    const a = cur;
    m.innerHTML = `<h1>${isNew ? 'نشاط جديد' : 'تعديل النشاط'}</h1><p class="sub">${isNew ? 'املأ البيانات ثم احفظ.' : 'عدّل ما تريد ثم احفظ.'}</p>
      <div class="card"><h2>البيانات الأساسية</h2><div class="cols">
        ${fld('عنوان النشاط', 'title', a.title)}${fld('الأيقونة (إيموجي)', 'icon', a.icon)}${fld('الفئة العمرية', 'age', a.age)}
        <label class="fld"><span>المجال</span><select data-p="cat">${CATEGORIES.map(c => `<option value="${c.id}" ${a.cat === c.id ? 'selected' : ''}>${c.icon} ${c.title}</option>`).join('')}</select></label>
        <label class="fld"><span>نوع النشاط</span><select id="typ">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}" ${a.type === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      </div>
      <label class="fld"><span>وصف قصير (يظهر على البطاقة)</span><input data-p="desc" value="${esc(a.desc)}"></label>
      <label class="fld"><span>تعليمات للطفل</span><input data-p="instruction" value="${esc(a.instruction)}"></label>
      <div class="hint">المعرّف: ${esc(a.id)}</div></div>
      <div class="card" id="te">${typeEditor()}</div>
      <div class="sticky-save"><button class="btn ok" id="save">💾 حفظ</button><button class="btn alt" id="cancel">إلغاء</button><span class="msg err" id="m"></span></div>`;

    const redraw = () => { $('#te', m).innerHTML = typeEditor(); addPickers(m); };
    addPickers(m);
    m.oninput = m.onchange = e => {
      const t = e.target, p = t.dataset && t.dataset.p; if (!p) return;
      if (t.type === 'radio') { if (t.checked) setPath(cur, p, +t.dataset.num); return; }
      setPath(cur, p, t.dataset.kind === 'lines' ? t.value.split('\n').map(s => s.trim()) : t.value);
    };
    $('#typ', m).onchange = e => {
      const keep = { id: cur.id, cat: cur.cat, icon: cur.icon, title: cur.title, age: cur.age, desc: cur.desc, instruction: cur.instruction };
      if (!confirm('تغيير النوع سيمسح محتوى النشاط الحالي (الأسئلة/العناصر). متابعة؟')) { e.target.value = cur.type; return; }
      cur = Object.assign(template(e.target.value), keep); redraw();
    };
    m.onclick = e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const act = b.dataset.act, i = +b.dataset.i, j = +b.dataset.j, base = b.dataset.base;
      const L = base ? getPath(cur, base) : null;
      if (act === 'addq') L.push(blankQ());
      else if (act === 'delq') L.splice(i, 1);
      else if (act === 'addopt') L[i].options.push('');
      else if (act === 'delopt') { if (L[i].options.length <= 2) return toast('يلزم خياران على الأقل', true); L[i].options.splice(j, 1); if (L[i].answer === j) L[i].answer = 0; else if (L[i].answer > j) L[i].answer--; }
      else if (act === 'additem') cur.items.push({ prompt: '', visual: '', tokens: ['', ''], join: ' ' });
      else if (act === 'delitem') cur.items.splice(i, 1);
      else if (act === 'letters') { const w = prompt('اكتب الكلمة لتقسيمها إلى حروف:'); if (w) { cur.items[i].tokens = [...w.trim()]; cur.items[i].join = ''; } }
      else if (act === 'addpair') cur.pairs.push({ a: '', b: '' });
      else if (act === 'delpair') cur.pairs.splice(i, 1);
      else if (act === 'addpage') cur.pages.push({ emoji: '📖', text: '' });
      else if (act === 'delpage') cur.pages.splice(i, 1);
      else return;
      redraw();
    };
    $('#cancel', m).onclick = () => go('acts');
    $('#save', m).onclick = () => {
      const r = validate(cur);
      if (r.error) { $('#m', m).textContent = '⚠️ ' + r.error; return; }
      const i = acts.findIndex(x => x.id === r.value.id);
      if (i >= 0) acts[i] = r.value; else acts.push(r.value);
      persist(); toast('تم الحفظ ✅ (اضغط «نشر» لتظهر على الموقع للجميع)'); go('acts');
    };
  }

  function cleanQs(list, label) {
    const out = [];
    for (let n = 0; n < list.length; n++) {
      const q = list[n];
      if (!String(q.q).trim()) return { error: `${label} ${n + 1}: اكتب نص السؤال` };
      const opts = q.options.map((t, i) => ({ t: String(t).trim(), i })).filter(x => x.t);
      if (opts.length < 2) return { error: `${label} ${n + 1}: أدخل خيارين على الأقل` };
      const ans = opts.findIndex(x => x.i === q.answer);
      if (ans < 0) return { error: `${label} ${n + 1}: حدّد الإجابة الصحيحة (الدائرة بجوار الخيار)` };
      out.push({ q: String(q.q).trim(), visual: String(q.visual || '').trim(), options: opts.map(x => x.t), answer: ans });
    }
    return { value: out };
  }
  function validate(a) {
    const v = clone(a);
    v.title = String(v.title).trim(); v.icon = String(v.icon).trim() || '⭐'; v.desc = String(v.desc).trim(); v.instruction = String(v.instruction).trim(); v.age = String(v.age).trim();
    if (!v.title) return { error: 'اكتب عنوان النشاط' };
    if (!v.desc) return { error: 'اكتب وصفًا قصيرًا للنشاط' };
    if (!v.instruction) return { error: 'اكتب تعليمات للطفل' };
    if (v.type === 'choice') { if (!v.items.length) return { error: 'أضف سؤالًا واحدًا على الأقل' }; const r = cleanQs(v.items, 'سؤال'); if (r.error) return r; v.items = r.value; }
    if (v.type === 'order') {
      if (!v.items.length) return { error: 'أضف عنصرًا واحدًا على الأقل' };
      for (let i = 0; i < v.items.length; i++) { const it = v.items[i]; it.prompt = String(it.prompt).trim(); it.visual = String(it.visual || '').trim(); it.tokens = it.tokens.map(t => String(t).trim()).filter(Boolean); if (!it.prompt) return { error: `عنصر ${i + 1}: اكتب الطلب` }; if (it.tokens.length < 2) return { error: `عنصر ${i + 1}: أدخل عنصرين على الأقل` }; }
    }
    if (v.type === 'custom') {
      v.path = String(v.path || '').trim().replace(/^\.?\//, '');
      if (!v.path) return { error: 'اكتب مسار الصفحة الرئيسية للنشاط' };
      if (/^[a-z][a-z0-9+.-]*:/i.test(v.path) || v.path.startsWith('//') || v.path.includes('..')) return { error: 'المسار يجب أن يكون نسبيًا داخل المشروع (بدون http أو ..)' };
      if (!/\.html?$/i.test(v.path)) return { error: 'المسار يجب أن ينتهي بملف .html' };
    }
    if (v.type === 'match') { v.pairs = v.pairs.map(p => ({ a: String(p.a).trim(), b: String(p.b).trim() })).filter(p => p.a && p.b); if (v.pairs.length < 2) return { error: 'أدخل زوجين على الأقل' }; }
    if (v.type === 'story') {
      v.pages = v.pages.map(p => ({ emoji: String(p.emoji).trim() || '📖', text: String(p.text).trim() })).filter(p => p.text);
      if (!v.pages.length) return { error: 'أضف صفحة واحدة على الأقل بنص' };
      const r = cleanQs(v.quiz || [], 'سؤال القصة'); if (r.error) return r; v.quiz = r.value;
    }
    return { value: v };
  }

  /* ================= الطلاب ================= */
  function viewStudents(m) {
    const list = DB.students();
    m.innerHTML = `<h1>الطلاب</h1><p class="sub">${list.length} طالب مسجّل</p>
      <div class="table-wrap"><table><thead><tr><th>الاسم</th><th>العمر</th><th>ولي الأمر</th><th>التليفون</th><th>التسجيل</th><th>الإجراءات</th></tr></thead><tbody>
      ${list.length ? list.map(s => `<tr><td><b>${esc(s.name)}</b></td><td>${esc(s.age || '—')}</td><td>${esc(s.guardian || '—')}</td><td dir="ltr" style="text-align:right">${esc(s.cc)} ${esc(s.phone)}</td><td>${fmt(s.created)}</td>
        <td><div class="acts"><button class="btn sm alt" data-p="${s.id}">🔑 كلمة مرور جديدة</button><button class="btn sm bad" data-d="${s.id}">🗑 حذف</button></div></td></tr>`).join('') : '<tr><td colspan="6" class="empty">لا يوجد طلاب مسجّلون بعد</td></tr>'}</tbody></table></div>`;
    $$('[data-p]', m).forEach(b => b.onclick = async () => { const pw = prompt('اكتب كلمة المرور الجديدة للطالب (٤ أحرف على الأقل):'); if (!pw) return; const r = await DB.setStudentPassword(b.dataset.p, pw); toast(r.ok ? 'تم تغيير كلمة المرور' : r.error, !r.ok); });
    $$('[data-d]', m).forEach(b => b.onclick = () => { const s = DB.students().find(x => x.id === b.dataset.d); if (confirm('حذف حساب الطالب «' + s.name + '» نهائيًا؟')) { DB.deleteStudent(s.id); toast('تم حذف الحساب'); go('students'); } });
  }

  /* ================= طلبات كلمة المرور ================= */
  const ST = { pending: ['بانتظار الموافقة', 'warn'], approved: ['تمت الموافقة', 'ok'], rejected: ['مرفوض', 'bad'], done: ['تم التغيير', 'gray'] };
  function viewResets(m) {
    const list = DB.resets().sort((a, b) => b.created - a.created);
    m.innerHTML = `<h1>طلبات كلمة المرور</h1><p class="sub">عندما ينسى طالب كلمة المرور تظهر رسالته هنا. وافق على الطلب لتظهر له شاشة كتابة كلمة مرور جديدة.</p>
      ${list.length ? list.map(r => `<div class="card"><div class="toolbar" style="margin:0">
        <div class="grow"><b>📩 الطالب «${esc(r.name)}» نسي كلمة المرور</b><div class="hint" dir="rtl">رقم التليفون: <span dir="ltr">${esc(r.cc)} ${esc(r.phone)}</span> · ${fmt(r.created)}</div></div>
        <span class="tag ${ST[r.status][1]}">${ST[r.status][0]}</span>
        ${r.status === 'pending' ? `<button class="btn sm ok" data-a="${r.id}">✔ موافقة</button><button class="btn sm bad" data-r="${r.id}">✖ رفض</button>` : ''}
        <button class="btn sm alt" data-x="${r.id}">حذف</button></div></div>`).join('') : '<div class="card empty">لا توجد طلبات حاليًا 🎉</div>'}`;
    $$('[data-a]', m).forEach(b => b.onclick = () => { DB.setResetStatus(b.dataset.a, 'approved'); toast('تمت الموافقة، سيظهر للطالب نموذج كلمة المرور الجديدة'); go('resets'); });
    $$('[data-r]', m).forEach(b => b.onclick = () => { DB.setResetStatus(b.dataset.r, 'rejected'); go('resets'); });
    $$('[data-x]', m).forEach(b => b.onclick = () => { DB.deleteReset(b.dataset.x); go('resets'); });
  }

  /* ================= GitHub ================= */
  async function gh(path, opt = {}) {
    const c = DB.ghGet();
    if (!c.owner || !c.repo || !c.token) throw new Error('أكمل إعدادات GitHub أولًا من صفحة «الإعدادات والنشر»');
    const method = opt.method || 'GET';
    const url = `https://api.github.com/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}/contents/${path.split('/').map(encodeURIComponent).join('/')}` + (method === 'GET' ? `?ref=${encodeURIComponent(c.branch || 'main')}` : '');
    const r = await fetch(url, { method, headers: { Authorization: 'Bearer ' + c.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, body: opt.body ? JSON.stringify(opt.body) : undefined });
    if (r.status === 404 && opt.allow404) return null;
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(r.status === 401 ? 'رمز الوصول (Token) غير صحيح أو منتهي' : (j.message || 'خطأ ' + r.status));
    return j;
  }
  async function ghPut(path, b64, message) {
    const c = DB.ghGet(); const ex = await gh(path, { allow404: true });
    return gh(path, { method: 'PUT', body: Object.assign({ message, content: b64, branch: c.branch || 'main' }, ex && ex.sha ? { sha: ex.sha } : {}) });
  }
  const b64 = s => btoa(unescape(encodeURIComponent(s)));

  async function publish(skipConfirm) {
    if (skipConfirm !== true && !confirm('سيتم نشر ' + acts.length + ' نشاط على GitHub ليظهر للجميع. متابعة؟')) return false;
    try {
      toast('جارٍ النشر...');
      const keys = Object.keys(DB.dirtyKeys()); if (!keys.includes('activities')) keys.push('activities');
      const NAMES = { activities: 'الأنشطة', posters: 'البوسترات', tools: 'الأدوات والكتب', videos: 'الفيديوهات' };
      for (const k of keys) {
        const data = k === 'activities' ? acts : ADMX.lists[k];
        if (!data) continue;
        await ghPut('content/' + k + '.json', b64(JSON.stringify(data, null, 2)), 'تحديث ' + (NAMES[k] || k) + ' من لوحة التحكم');
      }
      const c = DB.ghGet(); c.lastPublish = Date.now(); DB.ghSet(c);
      setDirty(false); refreshBanner();
      toast('تم النشر ✅ يظهر على الموقع خلال دقيقة تقريبًا');
      return true;
    } catch (e) { toast('فشل النشر: ' + e.message, true); return false; }
  }

  /* ================= رفع نشاط جاهز (مجلد) ================= */
  const SKIP = /(^|\/)(\.[^/]*|node_modules|__MACOSX|Thumbs\.db)(\/|$)/i;
  const fmtSize = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' ميجابايت' : Math.max(1, Math.round(n / 1024)) + ' كيلوبايت';
  const readB64 = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(f); });
  async function ghPutRetry(path, data, msg) { try { return await ghPut(path, data, msg); } catch (e) { await new Promise(r => setTimeout(r, 1200)); return ghPut(path, data, msg); } }

  function viewUpload(m) {
    const customs = acts.filter(a => a.type === 'custom');
    let picked = null;   // { files:[{f,rel}], html:[rel...] }
    m.innerHTML = `<h1>رفع نشاط جاهز (مجلد)</h1>
      <p class="sub">ارفع مجلد نشاط تفاعلي من تصميمك (HTML وCSS وJavaScript وصور وأصوات) فيظهر داخل المنصة مثل بقية الأنشطة.</p>
      <div class="card"><h2>١) اختر المجلد</h2>
        <input id="dir" type="file" webkitdirectory multiple>
        <div class="hint" style="margin-top:8px">يجب أن يحتوي المجلد على صفحة رئيسية (مثل <b dir="ltr">index.html</b>)، وتكون روابط الملفات داخله <b>نسبية</b> مثل <b dir="ltr">style.css</b> أو <b dir="ltr">img/a.png</b> وليست <b dir="ltr">/style.css</b>.</div>
        <div id="info" style="margin-top:10px"></div></div>
      <div id="step2"></div>`;

    $('#dir', m).onchange = async e => {
      const all = [...e.target.files].map(f => ({ f, rel: (f.webkitRelativePath || '').split('/').slice(1).join('/') })).filter(x => x.rel && !SKIP.test(x.rel));
      const info = $('#info', m), s2 = $('#step2', m);
      s2.innerHTML = ''; picked = null;
      if (!all.length) return info.innerHTML = '<div class="note">لم يتم العثور على ملفات. اختر المجلد نفسه (وليس ملفًا).</div>';
      const html = all.map(x => x.rel).filter(r => /\.html?$/i.test(r)).sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b));
      const big = all.filter(x => x.f.size > 25 * 1024 * 1024);
      const total = all.reduce((s, x) => s + x.f.size, 0);
      if (!html.length) return info.innerHTML = '<div class="note">لا يوجد ملف HTML داخل المجلد، والنشاط يحتاج صفحة رئيسية.</div>';
      if (big.length) return info.innerHTML = `<div class="note">هذه الملفات أكبر من ٢٥ ميجابايت وتحتاج تصغيرًا قبل الرفع: ${big.map(x => esc(x.rel)).join('، ')}</div>`;
      if (all.length > 400) return info.innerHTML = `<div class="note">عدد الملفات (${all.length}) كبير جدًا. اضغط الصور والأصوات أو قلّل عدد الملفات (الحد ٤٠٠ ملف).</div>`;
      picked = { files: all, html };
      const def = html.includes('index.html') ? 'index.html' : html[0];
      let warn = '';
      try { const t = await all.find(x => x.rel === def).f.text(); if (/(?:src|href)\s*=\s*["']\/(?!\/)/i.test(t) || /url\(\s*["']?\/(?!\/)/i.test(t)) warn = '<div class="note">⚠️ وجدت في الصفحة روابط تبدأ بـ <b dir="ltr">/</b> (مثل <b dir="ltr">/style.css</b>). على GitHub Pages قد لا تعمل، فاجعلها نسبية (<b dir="ltr">style.css</b> أو <b dir="ltr">./style.css</b>).</div>'; } catch (er) { }
      info.innerHTML = `<div class="note info">✔ تم اختيار <b>${all.length}</b> ملف (${fmtSize(total)}).</div>${warn}`;
      s2.innerHTML = `<div class="card"><h2>٢) بيانات النشاط</h2>
        <label class="fld"><span>هل هو نشاط جديد أم استبدال لنشاط مرفوع سابقًا؟</span><select id="rep"><option value="">نشاط جديد</option>${customs.map(a => `<option value="${esc(a.id)}">استبدال: ${esc(a.title)}</option>`).join('')}</select></label>
        <label class="fld"><span>الصفحة الرئيسية للنشاط</span><select id="entry" dir="ltr">${html.map(h => `<option value="${esc(h)}" ${h === def ? 'selected' : ''}>${esc(h)}</option>`).join('')}</select></label>
        <div class="cols">
          <label class="fld"><span>عنوان النشاط</span><input id="u-title"></label>
          <label class="fld"><span>الأيقونة (إيموجي)</span><input id="u-icon" value="🎮"></label>
          <label class="fld"><span>الفئة العمرية</span><input id="u-age" value="٥–٩ سنوات"></label>
          <label class="fld"><span>المجال</span><select id="u-cat">${CATEGORIES.map(c => `<option value="${c.id}">${c.icon} ${c.title}</option>`).join('')}</select></label>
        </div>
        <label class="fld"><span>وصف قصير (يظهر على البطاقة)</span><input id="u-desc"></label>
        <label class="fld"><span>تعليمات للطفل</span><input id="u-ins"></label>
        <label class="check" style="display:flex;gap:8px;align-items:center;margin:6px 0 12px"><input type="checkbox" id="u-pub" checked style="width:20px;height:20px"> انشر على الموقع مباشرة بعد الرفع</label>
        <div class="toolbar" style="margin:0"><button class="btn ok" id="go-up">🚀 رفع النشاط</button><button class="btn alt" id="cancel-up">إلغاء</button></div>
        <div class="msg" id="u-msg"></div>
        <div class="bar-wrap hidden" id="u-prog"><div class="bar-in" id="u-bar"></div></div></div>`;
      $('#cancel-up', m).onclick = () => go('acts');
      $('#rep', m).onchange = ev => {
        const a = acts.find(x => x.id === ev.target.value); if (!a) return;
        $('#u-title', m).value = a.title; $('#u-icon', m).value = a.icon; $('#u-age', m).value = a.age || ''; $('#u-cat', m).value = a.cat; $('#u-desc', m).value = a.desc || ''; $('#u-ins', m).value = a.instruction || '';
      };
      $('#go-up', m).onclick = doUpload;
    };

    async function doUpload() {
      const msg = t => { const el = $('#u-msg', m); el.textContent = t; el.className = 'msg err'; };
      const title = $('#u-title', m).value.trim(), desc = $('#u-desc', m).value.trim(), ins = $('#u-ins', m).value.trim();
      if (!title) return msg('اكتب عنوان النشاط');
      if (!desc) return msg('اكتب وصفًا قصيرًا');
      if (!ins) return msg('اكتب تعليمات للطفل');
      const c = DB.ghGet();
      if (!c.owner || !c.repo || !c.token) return msg('أكمل إعدادات GitHub أولًا من صفحة «الإعدادات والنشر»');
      const rep = acts.find(a => a.id === $('#rep', m).value);
      const dir = rep && rep.path && rep.path.includes('/') ? rep.path.replace(/\/[^/]*$/, '') : 'activities/act-' + DB.uid().slice(0, 6);
      const entry = $('#entry', m).value;
      const btn = $('#go-up', m); btn.disabled = true;
      const prog = $('#u-prog', m), bar = $('#u-bar', m); prog.classList.remove('hidden');
      const out = $('#u-msg', m); out.className = 'msg';
      try {
        const files = picked.files;
        for (let i = 0; i < files.length; i++) {
          out.textContent = `جارٍ رفع ${i + 1} من ${files.length}: ${files[i].rel}`;
          bar.style.width = (i / files.length * 100) + '%';
          await ghPutRetry(dir + '/' + files[i].rel, await readB64(files[i].f), 'رفع نشاط: ' + title);
        }
        bar.style.width = '100%';
        const entryObj = { id: rep ? rep.id : 'act-' + DB.uid(), cat: $('#u-cat', m).value, icon: $('#u-icon', m).value.trim() || '🎮', title, age: $('#u-age', m).value.trim(), desc, instruction: ins, type: 'custom', path: dir + '/' + entry };
        const i = acts.findIndex(a => a.id === entryObj.id);
        if (i >= 0) acts[i] = entryObj; else acts.push(entryObj);
        persist();
        if ($('#u-pub', m).checked) { const ok = await publish(true); if (!ok) { out.className = 'msg err'; out.textContent = 'رُفعت الملفات لكن فشل النشر. اضغط «انشر الآن» في الشريط الأصفر.'; btn.disabled = false; return; } }
        else toast('تم رفع الملفات وحفظ النشاط كمسودة. اضغط «انشر الآن» ليظهر للطلاب.');
        go('acts');
      } catch (e) { out.className = 'msg err'; out.textContent = 'فشل الرفع: ' + e.message + ' — يمكنك إعادة المحاولة (الملفات المرفوعة تُستبدل بلا ضرر).'; btn.disabled = false; }
    }
  }

  /* ================= الملفات ================= */
  let folder = 'images';
  const FOLDERS = { images: 'الصور (images)', sounds: 'الأصوات (sounds)', posters: 'البوسترات (posters)', files: 'الكتب والأدوات (files)' };
  async function viewFiles(m) {
    m.innerHTML = `<h1>الملفات</h1><p class="sub">ارفع الصور والأصوات والبوسترات والكتب مباشرة إلى مستودع GitHub.</p>
      <div class="card"><div class="toolbar" style="margin:0">
        <select id="fd" style="width:240px">${Object.entries(FOLDERS).map(([k, v]) => `<option value="${k}" ${folder === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
        <input id="fi" type="file" multiple style="width:auto;flex:1">
        <button class="btn ok" id="up">⬆ رفع</button></div>
        <div class="hint" style="margin-top:8px">لاستخدام الملف في نشاط أو بوستر اكتب مساره مثل: <b dir="ltr">${folder}/اسم-الملف</b></div></div>
      <div id="list" class="card"><div class="empty">جارٍ التحميل...</div></div>`;
    $('#fd', m).onchange = e => { folder = e.target.value; viewFiles(m); };
    $('#up', m).onclick = async () => {
      const fs = [...$('#fi', m).files]; if (!fs.length) return toast('اختر ملفًا أولًا', true);
      try {
        for (const f of fs) {
          if (f.size > 20 * 1024 * 1024) throw new Error('الملف ' + f.name + ' أكبر من ٢٠ ميجابايت');
          const data = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(f); });
          const name = f.name.replace(/[^\p{L}\p{N}._-]+/gu, '-');
          await ghPut(folder + '/' + name, data, 'رفع ملف من لوحة التحكم: ' + name);
        }
        toast('تم رفع الملفات ✅'); viewFiles(m);
      } catch (e) { toast('فشل الرفع: ' + e.message, true); }
    };
    const box = $('#list', m);
    try {
      const items = await gh(folder, { allow404: true });
      const files = (items || []).filter(i => i.type === 'file' && !/^(README|\.gitkeep)/i.test(i.name));
      box.innerHTML = files.length ? `<div class="file-list">${files.map(f => `<div class="file">${/\.(png|jpe?g|gif|webp|svg)$/i.test(f.name) ? `<img src="${esc(f.download_url)}" alt="">` : (/\.(mp3|wav|ogg|m4a)$/i.test(f.name) ? `<audio controls src="${esc(f.download_url)}" style="width:100%"></audio>` : '📄')}<div dir="ltr">${esc(f.name)}</div><button class="btn sm bad" data-d="${esc(f.path)}" data-s="${esc(f.sha)}">🗑 حذف</button></div>`).join('')}</div>` : '<div class="empty">المجلد فارغ أو غير موجود بعد (يُنشأ تلقائيًا عند أول رفع)</div>';
      $$('[data-d]', box).forEach(b => b.onclick = async () => { if (!confirm('حذف الملف من GitHub؟')) return; try { await gh(b.dataset.d, { method: 'DELETE', body: { message: 'حذف ملف من لوحة التحكم', sha: b.dataset.s, branch: DB.ghGet().branch || 'main' } }); toast('تم الحذف'); viewFiles(m); } catch (e) { toast(e.message, true); } });
    } catch (e) { box.innerHTML = `<div class="empty">⚠️ ${esc(e.message)}</div>`; }
  }

  /* ================= الإعدادات والنشر ================= */
  function viewSettings(m) {
    const c = DB.ghGet();
    m.innerHTML = `<h1>الإعدادات والنشر</h1><p class="sub">ربط اللوحة بمستودع GitHub لنشر الأنشطة ورفع الملفات.</p>
      <div class="card"><h2>🐙 ربط GitHub</h2>
        <div class="note info">أنشئ رمز وصول من GitHub ← Settings ← Developer settings ← Personal access tokens (Fine-grained) ← اختر مستودع المنصة فقط ← الصلاحية: <b>Contents: Read and write</b>. الرمز يُحفظ في هذا المتصفح فقط، فلا تدخله من جهاز عام ولا تشاركه مع أحد.</div>
        <div class="cols">
          <label class="fld"><span>اسم المستخدم أو المنظمة (Owner)</span><input id="o" dir="ltr" value="${esc(c.owner)}"></label>
          <label class="fld"><span>اسم المستودع (Repo)</span><input id="r" dir="ltr" value="${esc(c.repo)}"></label>
          <label class="fld"><span>الفرع (Branch)</span><input id="b" dir="ltr" value="${esc(c.branch || 'main')}"></label>
          <label class="fld"><span>رمز الوصول (Token)</span><input id="t" type="password" dir="ltr" value="${esc(c.token)}" autocomplete="off"></label>
        </div>
        <div class="toolbar"><button class="btn" id="sv">💾 حفظ</button><button class="btn alt" id="ts">🔌 اختبار الاتصال</button><button class="btn ok" id="pb">🚀 نشر الأنشطة الآن</button></div></div>
      <div class="card"><h2>📋 خطوات النشر السريعة</h2><ol style="margin:0;padding-inline-start:22px;line-height:2">
        <li>من «الأنشطة» اضغط <b>📁 رفع نشاط جاهز (مجلد)</b> أو <b>➕ نشاط جديد</b>.</li>
        <li>اترك خيار «انشر مباشرة» مفعّلًا، أو اضغط <b>🚀 انشر الآن</b> من الشريط الأصفر لاحقًا.</li>
        <li>انتظر دقيقة تقريبًا ثم حدّث صفحة المنصة (Ctrl+F5) فيظهر النشاط للجميع.</li></ol></div>
      <div class="card"><h2>🔐 تغيير كلمة مرور الإدارة</h2>
        <div class="cols"><label class="fld"><span>الحالية</span><input id="op" type="password" autocomplete="current-password"></label><label class="fld"><span>الجديدة (٨ أحرف على الأقل)</span><input id="np" type="password" autocomplete="new-password"></label></div>
        <button class="btn" id="cp">تغيير</button></div>`;
    const save = () => { const v = { owner: $('#o', m).value.trim(), repo: $('#r', m).value.trim(), branch: $('#b', m).value.trim() || 'main', token: $('#t', m).value.trim(), lastPublish: DB.ghGet().lastPublish }; DB.ghSet(v); return v; };
    $('#sv', m).onclick = () => { save(); toast('تم الحفظ'); };
    $('#ts', m).onclick = async () => {
      const v = save(); try { const r = await fetch(`https://api.github.com/repos/${encodeURIComponent(v.owner)}/${encodeURIComponent(v.repo)}`, { headers: { Authorization: 'Bearer ' + v.token, Accept: 'application/vnd.github+json' } }); const j = await r.json(); if (!r.ok) throw new Error(j.message || r.status); toast('الاتصال ناجح ✅ ' + (j.permissions && j.permissions.push ? '(صلاحية الكتابة متاحة)' : '(لا توجد صلاحية كتابة!)'), !(j.permissions && j.permissions.push)); } catch (e) { toast('فشل الاتصال: ' + e.message, true); }
    };
    $('#pb', m).onclick = () => { save(); publish(); };
    $('#cp', m).onclick = async () => { const r = await DB.adminChangePassword($('#op', m).value, $('#np', m).value); toast(r.ok ? 'تم تغيير كلمة المرور' : r.error, !r.ok); if (r.ok) { $('#op', m).value = ''; $('#np', m).value = ''; } };
  }

  /* ================= البدء ================= */
  async function start() {
    await loadActs();
    await ADMX.loadLists();
    if (!DB.adminExists()) return setupScreen();
    if (!DB.adminSession()) return loginScreen();
    shell();
  }
  /* واجهة مشتركة مع extra.js */
  window.ADM = { DB, esc, toast, go, gh, ghPut, ghPutRetry, b64, readB64, persistList };
  start();
})();
