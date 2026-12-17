/* extra.js — مكتبة الصور والأصوات + إدارة البوسترات والأدوات والكتب والفيديوهات
   يُحمَّل قبل admin.js ويستخدم الكائن window.ADM الذي يعرّفه admin.js */
(function () {
  'use strict';
  const X = window.ADMX = { views: {}, lists: { posters: [], tools: [], videos: [] } };
  const A = () => window.ADM;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clone = o => JSON.parse(JSON.stringify(o));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = (t, bad) => A().toast(t, bad);
  const safeName = n => String(n).replace(/[^\p{L}\p{N}._-]+/gu, '-').replace(/^-+|-+$/g, '') || 'file';
  const ytId = u => { const m = String(u || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtube-nocookie\.com\/embed\/)([\w-]{11})/); return m ? m[1] : ''; };

  /* ============ تحميل القوائم (نسخة العمل ← الملف المنشور ← الافتراضي) ============ */
  X.loadLists = async () => {
    for (const key of ['posters', 'tools', 'videos']) {
      const w = A().DB.getWorkingList(key);
      if (w) { X.lists[key] = w; continue; }
      let list = null;
      try { const r = await fetch('../content/' + key + '.json', { cache: 'no-store' }); if (r.ok) { const j = await r.json(); if (Array.isArray(j)) list = j; } } catch (e) { }
      if (!list) list = key === 'posters' ? clone(POSTERS) : key === 'tools' ? clone(TOOLS) : [];
      X.lists[key] = list;
    }
  };
  const persist = key => A().persistList(key, X.lists[key]);

  /* ============ رفع ملف مفرد إلى مجلد في GitHub ============ */
  async function uploadTo(dir, file) {
    const c = A().DB.ghGet();
    if (!c.owner || !c.repo || !c.token) throw new Error('أكمل إعدادات GitHub أولًا من صفحة «الإعدادات والنشر»');
    if (file.size > 25 * 1024 * 1024) throw new Error('الملف أكبر من ٢٥ ميجابايت');
    const name = safeName(file.name);
    await A().ghPutRetry(dir + '/' + name, await A().readB64(file), 'رفع ملف من لوحة التحكم: ' + name);
    return dir + '/' + name;
  }

  /* ============ نماذج الإدارة العامة (بوسترات / أدوات وكتب / فيديوهات) ============ */
  function fieldHTML(f, val) {
    const id = 'ff-' + f.k; let inner;
    val = val == null ? '' : val;
    if (f.type === 'textarea') inner = `<textarea id="${id}">${esc(val)}</textarea>`;
    else if (f.type === 'select') inner = `<select id="${id}">${f.options.map(([v, t]) => `<option value="${esc(v)}" ${String(val) === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
    else if (f.type === 'color') inner = `<input id="${id}" type="color" value="${esc(val || '#4D96FF')}" style="height:44px;padding:4px">`;
    else if (f.type === 'image' || f.type === 'file') inner = `<div class="opt-row"><input id="${id}" dir="ltr" value="${esc(val)}" placeholder="${esc(f.ph || '')}"><button type="button" class="btn sm alt" data-up="${f.k}">⬆ رفع</button>${f.type === 'image' ? `<button type="button" class="btn sm alt" data-lib="${f.k}">📚 المكتبة</button>` : ''}</div>`;
    else inner = `<input id="${id}" value="${esc(val)}" ${f.dir ? `dir="${f.dir}"` : ''} placeholder="${esc(f.ph || '')}">`;
    return `<label class="fld"><span>${f.label}</span>${inner}${f.hint ? `<span class="hint">${f.hint}</span>` : ''}</label>`;
  }

  function crud(m, cfg) {
    const key = cfg.key;
    function draw() {
      const list = X.lists[key];
      m.innerHTML = `<h1>${cfg.title}</h1><p class="sub">${cfg.sub}</p>
        <div class="toolbar"><button class="btn" id="add">➕ ${cfg.addLabel}</button></div>
        <div id="formbox"></div>
        <div class="table-wrap"><table><thead><tr>${cfg.cols.map(c => `<th>${c}</th>`).join('')}<th>الإجراءات</th></tr></thead><tbody>
        ${list.length ? list.map((it, i) => `<tr>${cfg.row(it).map(c => `<td>${c}</td>`).join('')}<td><div class="acts">
          <button class="btn sm" data-e="${i}">✏️ تعديل</button>
          <button class="btn sm alt" data-u="${i}" ${i === 0 ? 'disabled' : ''} title="أعلى">⬆</button>
          <button class="btn sm alt" data-dn="${i}" ${i === list.length - 1 ? 'disabled' : ''} title="أسفل">⬇</button>
          <button class="btn sm bad" data-d="${i}">🗑</button></div></td></tr>`).join('') : `<tr><td colspan="${cfg.cols.length + 1}" class="empty">${cfg.empty}</td></tr>`}
        </tbody></table></div>`;
      $('#add', m).onclick = () => form(-1);
      $$('[data-e]', m).forEach(b => b.onclick = () => form(+b.dataset.e));
      $$('[data-u]', m).forEach(b => b.onclick = () => move(+b.dataset.u, -1));
      $$('[data-dn]', m).forEach(b => b.onclick = () => move(+b.dataset.dn, 1));
      $$('[data-d]', m).forEach(b => b.onclick = () => {
        const it = X.lists[key][+b.dataset.d];
        if (confirm('حذف «' + (it.title || '') + '»؟' + (cfg.delNote ? '\n' + cfg.delNote : ''))) { X.lists[key].splice(+b.dataset.d, 1); persist(key); toast('تم الحذف (اضغط «انشر الآن» ليظهر على الموقع)'); draw(); }
      });
    }
    function move(i, d) {
      const l = X.lists[key]; const j = i + d; if (j < 0 || j >= l.length) return;
      [l[i], l[j]] = [l[j], l[i]]; persist(key); draw();
    }
    function form(i) {
      const isNew = i < 0;
      const item = isNew ? cfg.blank() : clone(X.lists[key][i]);
      const box = $('#formbox', m);
      box.innerHTML = `<div class="card"><h2>${isNew ? cfg.addLabel : 'تعديل'}</h2>
        <div class="cols">${cfg.fields.filter(f => !f.full).map(f => fieldHTML(f, item[f.k])).join('')}</div>
        ${cfg.fields.filter(f => f.full).map(f => fieldHTML(f, item[f.k])).join('')}
        <div class="toolbar" style="margin:0"><button class="btn ok" id="fsave" type="button">💾 حفظ</button><button class="btn alt" id="fcancel" type="button">إلغاء</button><span class="msg err" id="fmsg"></span></div></div>`;
      box.scrollIntoView({ behavior: 'smooth', block: 'start' });
      $('#fcancel', box).onclick = () => { box.innerHTML = ''; };
      $$('[data-up]', box).forEach(b => b.onclick = () => {
        const f = cfg.fields.find(x => x.k === b.dataset.up);
        const fi = document.createElement('input'); fi.type = 'file'; fi.accept = f.accept || '';
        fi.onchange = async () => {
          const file = fi.files[0]; if (!file) return;
          b.disabled = true; const old = b.textContent; b.textContent = 'جارٍ الرفع...';
          try { $('#ff-' + f.k, box).value = await uploadTo(f.dir, file); toast('تم رفع الملف ✅'); } catch (e) { toast(e.message, true); }
          b.disabled = false; b.textContent = old;
        };
        fi.click();
      });
      $$('[data-lib]', box).forEach(b => b.onclick = async () => { const p = await X.pickImage(); if (p) $('#ff-' + b.dataset.lib, box).value = p; });
      $('#fsave', box).onclick = () => {
        const out = Object.assign({}, item);
        cfg.fields.forEach(f => { out[f.k] = String($('#ff-' + f.k, box).value || '').trim(); });
        const r = cfg.finalize(out);
        if (r) return ($('#fmsg', box).textContent = '⚠️ ' + r);
        if (isNew) X.lists[key].push(out); else X.lists[key][i] = out;
        persist(key); toast('تم الحفظ ✅ (اضغط «انشر الآن» ليظهر على الموقع)'); draw();
      };
    }
    draw();
  }

  const swatch = c => `<span style="display:inline-block;width:26px;height:26px;border-radius:8px;background:${esc(c)};border:1px solid #0002;vertical-align:middle"></span>`;

  X.views.posters = m => crud(m, {
    key: 'posters', title: 'البوسترات التعليمية', sub: 'أضف بوستراً بصورته، أو عدّل أو احذف أو غيّر الترتيب. تظهر في صفحة «البوسترات».',
    addLabel: 'إضافة بوستر', empty: 'لا توجد بوسترات بعد', cols: ['البوستر', 'اللون', 'الصورة'],
    delNote: 'ملف الصورة نفسه يبقى في GitHub ويمكنك حذفه من «ملفات عامة».',
    blank: () => ({ title: '', desc: '', emoji: '🖼️', color: '#4D96FF', image: '' }),
    row: p => [`<b>${esc(p.emoji)} ${esc(p.title)}</b><div class="hint">${esc(p.desc)}</div>`, swatch(p.color), p.image ? `<span class="tag ok">✔ ${esc(p.image.split('/').pop())}</span>` : '<span class="tag gray">بدون صورة (قريباً)</span>'],
    fields: [
      { k: 'title', label: 'عنوان البوستر' }, { k: 'emoji', label: 'أيقونة بديلة (إيموجي)' },
      { k: 'color', label: 'لون الغلاف', type: 'color' },
      { k: 'desc', label: 'وصف قصير', full: true },
      { k: 'image', label: 'صورة البوستر', type: 'image', dir: 'posters', accept: 'image/*', ph: 'posters/اسم-الصورة.png', full: true, hint: 'ارفع صورة جديدة، أو اختر من المكتبة، أو اترك الحقل فارغاً فتظهر بطاقة «قريباً».' },
    ],
    finalize: o => !o.title ? 'اكتب عنوان البوستر' : (o.image && /^[a-z][a-z0-9+.-]*:/i.test(o.image) && !/^https?:/i.test(o.image) ? 'مسار الصورة غير صحيح' : ''),
  });

  X.views.tools = m => crud(m, {
    key: 'tools', title: 'الأدوات والكتب', sub: 'أضف كتاباً أو أداة مع ملف PDF وغلاف، وضع عليها «جديد» أو «قريباً».',
    addLabel: 'إضافة كتاب أو أداة', empty: 'لا توجد أدوات أو كتب بعد', cols: ['العنوان', 'النوع', 'الحالة', 'الملف'],
    delNote: 'الملف نفسه يبقى في GitHub ويمكنك حذفه من «ملفات عامة».',
    blank: () => ({ title: '', kind: 'كتاب', desc: '', emoji: '📘', color: '#FF6B6B', link: '', cover: '', badge: '' }),
    row: t => [`<b>${esc(t.emoji)} ${esc(t.title)}</b><div class="hint">${esc(t.desc)}</div>`, `<span class="tag">${esc(t.kind)}</span>`,
      t.badge === 'new' ? '<span class="tag warn">جديد ✨</span>' : (t.badge === 'soon' || !t.link) ? '<span class="tag gray">قريباً</span>' : '<span class="tag ok">متاح</span>',
      t.link ? `<span class="tag ok">✔</span>` : '—'],
    fields: [
      { k: 'title', label: 'العنوان' }, { k: 'kind', label: 'النوع', type: 'select', options: [['كتاب', 'كتاب'], ['أداة', 'أداة']] },
      { k: 'emoji', label: 'أيقونة بديلة (إيموجي)' }, { k: 'color', label: 'اللون', type: 'color' },
      { k: 'badge', label: 'شارة الإعلان', type: 'select', options: [['', 'بدون'], ['new', 'جديد ✨'], ['soon', 'قريباً']] },
      { k: 'desc', label: 'وصف قصير', full: true },
      { k: 'cover', label: 'صورة الغلاف (اختياري)', type: 'image', dir: 'images', accept: 'image/*', ph: 'images/cover.png', full: true },
      { k: 'link', label: 'الملف (PDF مرفوع) أو رابط خارجي', type: 'file', dir: 'files', accept: '', ph: 'files/book.pdf أو https://...', full: true, hint: 'ارفع الملف من هنا أو الصق رابطاً. إن تركته فارغاً تظهر البطاقة «قريباً».' },
    ],
    finalize: o => !o.title ? 'اكتب العنوان' : (/^(javascript|data):/i.test(o.link) ? 'الرابط غير صالح' : ''),
  });

  X.views.videos = m => crud(m, {
    key: 'videos', title: 'الفيديوهات', sub: 'الصق رابط فيديو يوتيوب واكتب عنواناً. تظهر أسفل البوسترات، وتفتح يوتيوب عند الضغط.',
    addLabel: 'إضافة فيديو', empty: 'لا توجد فيديوهات بعد', cols: ['الصورة', 'العنوان', 'الرابط'],
    blank: () => ({ title: '', url: '', thumb: '', id: '' }),
    row: v => [v.id ? `<img src="${esc(v.thumb || 'https://img.youtube.com/vi/' + v.id + '/default.jpg')}" alt="" style="width:96px;border-radius:8px;display:block">` : '—', `<b>${esc(v.title)}</b>`, v.id ? `<a href="https://www.youtube.com/watch?v=${esc(v.id)}" target="_blank" rel="noopener" dir="ltr">▶ ${esc(v.id)}</a>` : '—'],
    fields: [
      { k: 'url', label: 'رابط الفيديو على يوتيوب', dir: 'ltr', ph: 'https://www.youtube.com/watch?v=...', full: true, hint: 'يقبل روابط watch وyoutu.be وshorts.' },
      { k: 'title', label: 'عنوان البطاقة', full: true },
      { k: 'thumb', label: 'صورة بديلة (اختياري، وإلا تُؤخذ تلقائياً من يوتيوب)', type: 'image', dir: 'images', accept: 'image/*', ph: 'images/thumb.png', full: true },
    ],
    finalize: o => { o.id = ytId(o.url); return !o.title ? 'اكتب عنوان الفيديو' : !o.id ? 'رابط يوتيوب غير صحيح' : ''; },
  });

  /* ============ مكتبة الصور والأصوات ============ */
  const LIB = {
    images: { title: 'الصور', icon: '🖼️', accept: 'image/*', ext: /\.(png|jpe?g|gif|webp|svg)$/i },
    sounds: { title: 'الأصوات', icon: '🔊', accept: 'audio/*', ext: /\.(mp3|wav|ogg|m4a|aac)$/i },
  };
  const S = { type: 'images', folder: '', q: '', files: [], keep: null };
  const cache = {};

  async function listFolders(type, force) {
    if (!force && cache[type]) return cache[type];
    const items = await A().gh('library/' + type, { allow404: true });
    return (cache[type] = (items || []).filter(i => i.type === 'dir').map(i => i.name).sort((a, b) => a.localeCompare(b, 'ar')));
  }
  async function listFiles(type, folder) {
    const items = (await A().gh('library/' + type + '/' + folder, { allow404: true })) || [];
    return { files: items.filter(i => i.type === 'file' && LIB[type].ext.test(i.name)).sort((a, b) => a.name.localeCompare(b.name, 'ar')), keep: items.find(i => i.name === '.gitkeep') || null };
  }
  const folderOptions = (arr, sel) => `<option value="">— اختر مجلداً —</option>${arr.map(f => `<option value="${esc(f)}" ${f === sel ? 'selected' : ''}>${esc(f)}</option>`).join('')}`;
  const copy = async t => { try { await navigator.clipboard.writeText(t); toast('تم نسخ المسار ✅'); } catch (e) { prompt('انسخ المسار:', t); } };
  const sitePath = f => `library/${S.type}/${S.folder}/${f.name}`;

  X.views.library = async m => {
    m.innerHTML = `<h1>مكتبة الصور والأصوات</h1>
      <p class="sub">ارفع الملف مرة واحدة هنا ثم استخدمه في أي نشاط. اختر مجلداً (خضار، فاكهة، أفعال...) ثم ابحث داخله.</p>
      <div class="card"><div class="toolbar">
        <div class="tabs"><button type="button" data-t="images">🖼️ الصور</button><button type="button" data-t="sounds">🔊 الأصوات</button></div>
        <select id="lf" style="width:240px"><option>جارٍ التحميل...</option></select>
        <button class="btn alt" id="nf" type="button">➕ مجلد جديد</button></div>
        <div id="lbody"><div class="empty">اختر مجلداً لعرض ملفاته</div></div></div>`;
    $$('.tabs button', m).forEach(b => { b.classList.toggle('on', b.dataset.t === S.type); b.onclick = () => { S.type = b.dataset.t; S.folder = ''; S.q = ''; X.views.library(m); }; });
    const sel = $('#lf', m), body = $('#lbody', m);
    let folders = [];
    try { folders = await listFolders(S.type); } catch (e) { sel.innerHTML = '<option>—</option>'; body.innerHTML = `<div class="note">⚠️ ${esc(e.message)}</div>`; return; }
    sel.innerHTML = folderOptions(folders, S.folder);
    sel.onchange = () => { S.folder = sel.value; S.q = ''; showFolder(); };
    $('#nf', m).onclick = async () => {
      let n = prompt('اسم المجلد الجديد (مثل: خضار، فاكهة، أفعال، سلوكيات، أدوات، مهن):'); if (!n) return;
      n = n.replace(/[\\/:*?"<>|#%]+/g, '-').replace(/\s+/g, ' ').trim(); if (!n) return;
      if (folders.includes(n)) { S.folder = n; sel.value = n; return showFolder(); }
      try {
        await A().ghPutRetry(`library/${S.type}/${n}/.gitkeep`, A().b64('keep'), 'إنشاء مجلد في المكتبة: ' + n);
        folders = await listFolders(S.type, true); S.folder = n; sel.innerHTML = folderOptions(folders, n); toast('تم إنشاء المجلد ✅'); showFolder();
      } catch (e) { toast('تعذّر إنشاء المجلد: ' + e.message, true); }
    };
    if (S.folder) showFolder();

    async function showFolder() {
      if (!S.folder) { body.innerHTML = '<div class="empty">اختر مجلداً لعرض ملفاته</div>'; return; }
      body.innerHTML = `<div class="toolbar"><input id="fi" type="file" multiple accept="${LIB[S.type].accept}" style="width:auto;flex:1;min-width:200px"><button class="btn ok" id="up" type="button">⬆ رفع إلى «${esc(S.folder)}»</button></div>
        <div id="inner"><div class="empty">جارٍ التحميل...</div></div>`;
      $('#up', body).onclick = async () => {
        const fs = [...$('#fi', body).files]; if (!fs.length) return toast('اختر ملفاً أو أكثر أولاً', true);
        const btn = $('#up', body); btn.disabled = true;
        try { for (let i = 0; i < fs.length; i++) { btn.textContent = `جارٍ الرفع ${i + 1} من ${fs.length}...`; await uploadTo(`library/${S.type}/${S.folder}`, fs[i]); } toast('تم الرفع ✅'); showFolder(); }
        catch (e) { toast('فشل الرفع: ' + e.message, true); btn.disabled = false; btn.textContent = 'إعادة المحاولة'; }
      };
      try { const r = await listFiles(S.type, S.folder); S.files = r.files; S.keep = r.keep; } catch (e) { $('#inner', body).innerHTML = `<div class="note">⚠️ ${esc(e.message)}</div>`; return; }
      $('#inner', body).innerHTML = `${S.files.length ? `<div class="toolbar"><input id="lq" placeholder="🔎 ابحث في المجلد..." value="${esc(S.q)}" style="width:260px"><span class="hint">${S.files.length} ملف</span></div>` : ''}<div id="grid"></div>`;
      const q = $('#lq', body); if (q) q.oninput = () => { S.q = q.value; grid(); };
      grid();
    }

    function grid() {
      const g = $('#grid', body); if (!g) return;
      const list = S.files.filter(f => !S.q || f.name.toLowerCase().includes(S.q.toLowerCase()));
      if (!S.files.length) {
        g.innerHTML = `<div class="empty">هذا المجلد فارغ. ارفع ملفات إليه.${S.keep ? '<br><button class="btn sm bad" id="df" type="button" style="margin-top:10px">🗑 حذف المجلد</button>' : ''}</div>`;
        const d = $('#df', g); if (d) d.onclick = async () => {
          if (!confirm('حذف المجلد الفارغ «' + S.folder + '»؟')) return;
          try { await A().gh(S.keep.path, { method: 'DELETE', body: { message: 'حذف مجلد من المكتبة', sha: S.keep.sha, branch: A().DB.ghGet().branch || 'main' } }); folders = await listFolders(S.type, true); S.folder = ''; sel.innerHTML = folderOptions(folders, ''); body.innerHTML = '<div class="empty">اختر مجلداً لعرض ملفاته</div>'; toast('تم حذف المجلد'); } catch (e) { toast(e.message, true); }
        };
        return;
      }
      if (!list.length) { g.innerHTML = '<div class="empty">لا توجد نتائج مطابقة</div>'; return; }
      g.innerHTML = `<div class="lib-grid">${list.map((f, i) => `<div class="lib-item">
        ${S.type === 'images' ? `<img src="${esc(f.download_url)}" alt="" loading="lazy">` : `<audio controls preload="none" src="${esc(f.download_url)}" style="width:100%"></audio>`}
        <div dir="ltr" style="word-break:break-all;margin:6px 0">${esc(f.name)}</div>
        <div class="acts"><button class="btn sm alt" data-c1="${i}" type="button" title="للاستخدام في نماذج المنصة">📋 مسار المنصة</button><button class="btn sm alt" data-c2="${i}" type="button" title="للاستخدام داخل كود نشاط جاهز">📋 مسار نشاط</button><button class="btn sm bad" data-x="${i}" type="button">🗑</button></div></div>`).join('')}</div>`;
      $$('[data-c1]', g).forEach(b => b.onclick = () => copy(sitePath(list[+b.dataset.c1])));
      $$('[data-c2]', g).forEach(b => b.onclick = () => copy('../../' + sitePath(list[+b.dataset.c2])));
      $$('[data-x]', g).forEach(b => b.onclick = async () => {
        const f = list[+b.dataset.x]; if (!confirm('حذف «' + f.name + '» من المكتبة؟ ستتوقف الأنشطة التي تستخدمه عن عرضه.')) return;
        try { await A().gh(f.path, { method: 'DELETE', body: { message: 'حذف ملف من المكتبة: ' + f.name, sha: f.sha, branch: A().DB.ghGet().branch || 'main' } }); toast('تم الحذف'); showFolder(); } catch (e) { toast(e.message, true); }
      });
    }
  };

  /* ============ نافذة اختيار صورة من المكتبة (تُستخدم داخل نماذج الأنشطة) ============ */
  X.pickImage = () => new Promise(resolve => {
    const back = document.createElement('div'); back.className = 'modal-back';
    back.innerHTML = `<div class="modal" role="dialog" aria-label="اختيار صورة من المكتبة"><div class="sub-h"><h2 style="margin:0">📚 اختر صورة من المكتبة</h2><button class="btn sm alt" id="pc" type="button">✕ إغلاق</button></div>
      <div class="toolbar"><select id="pf" style="width:240px"><option>جارٍ التحميل...</option></select><input id="pq" placeholder="🔎 ابحث..." style="width:220px" disabled></div><div id="pg"><div class="empty">اختر مجلداً</div></div></div>`;
    document.body.appendChild(back);
    const done = v => { back.remove(); resolve(v); };
    $('#pc', back).onclick = () => done(null);
    back.addEventListener('click', e => { if (e.target === back) done(null); });
    const pf = $('#pf', back), pq = $('#pq', back), pg = $('#pg', back); let files = [], folder = '';
    const paint = () => {
      const l = files.filter(f => !pq.value || f.name.toLowerCase().includes(pq.value.toLowerCase()));
      pg.innerHTML = l.length ? `<div class="lib-grid">${l.map((f, i) => `<div class="lib-item pick" data-i="${i}" tabindex="0"><img src="${esc(f.download_url)}" alt="" loading="lazy"><div dir="ltr" style="word-break:break-all;margin-top:6px">${esc(f.name)}</div></div>`).join('')}</div>` : '<div class="empty">لا توجد صور</div>';
      $$('.pick', pg).forEach(el => el.onclick = () => done(`library/images/${folder}/${l[+el.dataset.i].name}`));
    };
    pq.oninput = paint;
    (async () => {
      try {
        const fl = await listFolders('images'); pf.innerHTML = folderOptions(fl, '');
        if (!fl.length) pg.innerHTML = '<div class="empty">لا توجد مجلدات بعد. أنشئ مجلداً وارفع صوراً من «مكتبة الصور والأصوات».</div>';
      } catch (e) { pf.innerHTML = '<option>—</option>'; pg.innerHTML = `<div class="note">⚠️ ${esc(e.message)}</div>`; }
    })();
    pf.onchange = async () => {
      folder = pf.value; pq.value = ''; pq.disabled = !folder; if (!folder) { pg.innerHTML = '<div class="empty">اختر مجلداً</div>'; return; }
      pg.innerHTML = '<div class="empty">جارٍ التحميل...</div>';
      try { files = (await listFiles('images', folder)).files; paint(); } catch (e) { pg.innerHTML = `<div class="note">⚠️ ${esc(e.message)}</div>`; }
    };
  });
})();
