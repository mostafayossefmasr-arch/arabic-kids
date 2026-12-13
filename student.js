/* student.js — شاشات الطالب: دخول / إنشاء حساب / نسيت كلمة المرور / كلمة مرور جديدة */
const StudentUI = (function () {
  'use strict';
  const DB = TA_DB, esc = DB.esc;
  const $ = (s, r = document) => r.querySelector(s);

  const COUNTRIES = [
    { n: 'مصر', c: 'eg', d: '+20' }, { n: 'السعودية', c: 'sa', d: '+966' }, { n: 'الإمارات', c: 'ae', d: '+971' },
    { n: 'الكويت', c: 'kw', d: '+965' }, { n: 'قطر', c: 'qa', d: '+974' }, { n: 'البحرين', c: 'bh', d: '+973' },
    { n: 'سلطنة عُمان', c: 'om', d: '+968' }, { n: 'الأردن', c: 'jo', d: '+962' }, { n: 'فلسطين', c: 'ps', d: '+970' },
    { n: 'لبنان', c: 'lb', d: '+961' }, { n: 'سوريا', c: 'sy', d: '+963' }, { n: 'العراق', c: 'iq', d: '+964' },
    { n: 'اليمن', c: 'ye', d: '+967' }, { n: 'ليبيا', c: 'ly', d: '+218' }, { n: 'تونس', c: 'tn', d: '+216' },
    { n: 'الجزائر', c: 'dz', d: '+213' }, { n: 'المغرب', c: 'ma', d: '+212' }, { n: 'السودان', c: 'sd', d: '+249' },
    { n: 'موريتانيا', c: 'mr', d: '+222' }, { n: 'الصومال', c: 'so', d: '+252' }, { n: 'جيبوتي', c: 'dj', d: '+253' },
    { n: 'جزر القمر', c: 'km', d: '+269' }, { n: 'تركيا', c: 'tr', d: '+90' }, { n: 'المملكة المتحدة', c: 'gb', d: '+44' },
    { n: 'ألمانيا', c: 'de', d: '+49' }, { n: 'فرنسا', c: 'fr', d: '+33' }, { n: 'إيطاليا', c: 'it', d: '+39' },
    { n: 'إسبانيا', c: 'es', d: '+34' }, { n: 'هولندا', c: 'nl', d: '+31' }, { n: 'السويد', c: 'se', d: '+46' },
    { n: 'الولايات المتحدة', c: 'us', d: '+1' }, { n: 'كندا', c: 'ca', d: '+1' }, { n: 'أستراليا', c: 'au', d: '+61' },
  ];
  const flag = c => `<img class="flag" src="https://flagcdn.com/w40/${c}.png" alt="" width="28" height="20" loading="lazy">`;

  /* ---------- حقل رقم التليفون مع علم الدولة وكودها ---------- */
  function phoneField() {
    const d = COUNTRIES[0];
    return `<div class="phone" data-phone data-cc="${d.d}" data-iso="${d.c}">
      <div class="cc">
        <button type="button" class="cc-btn" aria-label="اختيار الدولة">${flag(d.c)}<b>${d.d}</b><i>▾</i></button>
        <div class="cc-list" hidden>
          <input class="cc-search" placeholder="ابحث عن دولة..." aria-label="ابحث عن دولة">
          <ul>${COUNTRIES.map(c => `<li data-iso="${c.c}" data-d="${c.d}">${flag(c.c)}<span>${c.n}</span><b>${c.d}</b></li>`).join('')}</ul>
        </div>
      </div>
      <input class="ph-input" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="رقم التليفون" dir="ltr" aria-label="رقم التليفون">
    </div>`;
  }
  function setCountry(p, iso, d) {
    p.dataset.cc = d; p.dataset.iso = iso;
    $('.cc-btn', p).innerHTML = flag(iso) + '<b>' + d + '</b><i>▾</i>';
  }
  function bindPhone(root) {
    root.querySelectorAll('[data-phone]').forEach(p => {
      const btn = $('.cc-btn', p), list = $('.cc-list', p);
      btn.onclick = e => { e.stopPropagation(); document.querySelectorAll('.cc-list').forEach(l => { if (l !== list) l.hidden = true; }); list.hidden = !list.hidden; if (!list.hidden) $('.cc-search', p).focus(); };
      list.onclick = e => e.stopPropagation();
      $('.cc-search', p).oninput = e => { const q = e.target.value.trim(); p.querySelectorAll('li').forEach(li => { li.hidden = !!q && !li.textContent.includes(q); }); };
      p.querySelectorAll('li').forEach(li => li.onclick = () => { setCountry(p, li.dataset.iso, li.dataset.d); list.hidden = true; });
    });
  }
  document.addEventListener('click', () => document.querySelectorAll('.cc-list').forEach(l => { l.hidden = true; }));
  const readPhone = root => { const p = $('[data-phone]', root); return { cc: p.dataset.cc, phone: $('.ph-input', p).value }; };
  function fillPhone(root, cc, phone) {
    const p = $('[data-phone]', root); if (!p) return;
    const c = COUNTRIES.find(x => x.d === cc); if (c) setCountry(p, c.c, c.d);
    $('.ph-input', p).value = phone || '';
  }

  /* ---------- قوالب الشاشات ---------- */
  const shell = (icon, title, sub, inner, foot) => `
    <section class="auth-wrap"><div class="auth-card">
      <div class="auth-head"><span class="auth-ic">${icon}</span><h1>${title}</h1><p>${sub}</p></div>
      ${inner}${foot ? `<div class="auth-foot">${foot}</div>` : ''}
    </div></section>`;
  const pwField = (id, label, auto) => `<label class="field"><span>${label}</span><div class="pw"><input id="${id}" type="password" autocomplete="${auto}" required><button type="button" class="eye" aria-label="إظهار كلمة المرور">👁</button></div></label>`;

  const takeFlash = () => { try { const f = JSON.parse(sessionStorage.getItem('ta_flash') || 'null'); sessionStorage.removeItem('ta_flash'); return f; } catch (e) { return null; } };

  function render(sub) {
    sub = sub || '';
    const me = DB.session();
    if (me && (sub === '' || sub === 'login' || sub === 'me')) return viewMe(me);
    if (sub === 'register') return viewRegister();
    if (sub === 'forgot') return viewForgot();
    if (sub === 'reset') return viewReset();
    return viewLogin();
  }

  function viewLogin() {
    const f = takeFlash();
    return shell('🧒', 'دخول الطالب', 'أهلًا بك! اكتب اسمك وكلمة المرور',
      `<form id="f-login" novalidate>
        <label class="field"><span>اسم الطالب</span><input id="l-name" autocomplete="username" value="${esc(f && f.name || '')}" required></label>
        ${pwField('l-pw', 'كلمة المرور', 'current-password')}
        <div class="check-row">
          <label class="check"><input type="checkbox" id="l-rem"><span>تذكرني</span></label>
          <a class="link" href="#/student/forgot">نسيت كلمة المرور؟</a>
        </div>
        <div class="msg ${f ? 'ok' : ''}" id="msg" role="alert">${f ? esc(f.text) : ''}</div>
        <button class="btn btn-block" type="submit">دخول 🚀</button>
      </form>`,
      'ليس لديك حساب؟ <a class="link" href="#/student/register">إنشاء حساب جديد</a>');
  }

  function viewRegister() {
    const ages = [5, 6, 7, 8, 9, 10, 11, 12].map(a => `<option value="${a}">${a} سنوات</option>`).join('');
    return shell('✨', 'إنشاء حساب جديد', 'املأ بيانات الطالب لنبدأ رحلة التعلّم',
      `<form id="f-reg" novalidate>
        <label class="field"><span>اسم الطالب</span><input id="r-name" autocomplete="username" required></label>
        <div class="two">
          <label class="field"><span>العمر</span><select id="r-age"><option value="">اختر</option>${ages}</select></label>
          <label class="field"><span>اسم ولي الأمر (اختياري)</span><input id="r-guard"></label>
        </div>
        <div class="field"><span>رقم التليفون</span>${phoneField()}</div>
        ${pwField('r-pw', 'كلمة المرور', 'new-password')}
        ${pwField('r-pw2', 'تأكيد كلمة المرور', 'new-password')}
        <div class="msg" id="msg" role="alert"></div>
        <button class="btn btn-block green" type="submit">إنشاء الحساب 🎉</button>
      </form>`,
      'لديك حساب؟ <a class="link" href="#/student/login">تسجيل الدخول</a>');
  }

  function viewForgot() {
    return shell('🔑', 'نسيت كلمة المرور', 'اكتب اسمك ورقم تليفونك وسنرسل طلبك إلى إدارة المنصة',
      `<form id="f-forgot" novalidate>
        <label class="field"><span>اسم الطالب</span><input id="f-name" autocomplete="username" required></label>
        <div class="field"><span>رقم التليفون</span>${phoneField()}</div>
        <div class="msg" id="msg" role="alert"></div>
        <button class="btn btn-block" type="submit">إرسال الطلب للإدارة 📨</button>
      </form>
      <div id="sent" hidden>
        <div class="sent-box"><div class="big">📨</div><h3>تم إرسال طلبك للإدارة</h3>
        <p>بعد موافقة الإدارة ستظهر لك شاشة كتابة كلمة مرور جديدة. اضغط الزر بالأسفل للتحقق من حالة طلبك.</p></div>
        <div class="msg" id="msg2" role="status"></div>
        <button class="btn btn-block green" id="check" type="button">تحقق من حالة طلبي 🔄</button>
      </div>`,
      'تذكّرت كلمة المرور؟ <a class="link" href="#/student/login">العودة للدخول</a> · <a class="link" href="#/student/reset">تمت الموافقة على طلبي</a>');
  }

  function viewReset() {
    return shell('🔐', 'كلمة مرور جديدة', 'اكتب اسمك ورقم تليفونك ثم كلمة المرور الجديدة',
      `<form id="f-reset" novalidate>
        <label class="field"><span>اسم الطالب</span><input id="x-name" autocomplete="username" required></label>
        <div class="field"><span>رقم التليفون</span>${phoneField()}</div>
        ${pwField('x-pw', 'كلمة المرور الجديدة', 'new-password')}
        ${pwField('x-pw2', 'تأكيد كلمة المرور الجديدة', 'new-password')}
        <div class="msg" id="msg" role="alert"></div>
        <button class="btn btn-block green" type="submit">حفظ كلمة المرور ✅</button>
      </form>`,
      '<a class="link" href="#/student/login">العودة لتسجيل الدخول</a>');
  }

  function viewMe(me) {
    const stars = Object.values(DB.getStarsMap()).reduce((a, b) => a + b, 0);
    const done = Object.keys(DB.getStarsMap()).length;
    return shell('🌟', 'مرحبًا يا ' + esc(me.name), 'سعداء برؤيتك! هيا نتعلّم ونلعب',
      `<div class="me-stats"><div><b>${stars}</b><span>⭐ نجومي</span></div><div><b>${done}</b><span>🎮 أنشطة أنهيتها</span></div></div>
       <a class="btn btn-block" href="#/activities">🚀 ابدأ التعلّم</a>
       <button class="btn btn-block alt" id="logout" type="button" style="margin-top:12px">تسجيل الخروج</button>`);
  }

  /* ---------- ربط الأحداث ---------- */
  function bind(root, sub) {
    sub = sub || '';
    bindPhone(root);
    root.querySelectorAll('.eye').forEach(b => b.onclick = () => { const i = b.previousElementSibling; i.type = i.type === 'password' ? 'text' : 'password'; });
    const msg = (t, ok, id) => { const m = $(id || '#msg', root); if (m) { m.textContent = t || ''; m.className = 'msg ' + (t ? (ok ? 'ok' : 'err') : ''); } };
    const flash = (text, name) => { try { sessionStorage.setItem('ta_flash', JSON.stringify({ text, name })); } catch (e) { } };

    const lo = $('#logout', root);
    if (lo) lo.onclick = () => { DB.logout(); refreshNav(); location.hash = '#/student/login'; };

    const fl = $('#f-login', root);
    if (fl) fl.onsubmit = async e => {
      e.preventDefault();
      const name = $('#l-name').value, pw = $('#l-pw').value;
      if (!name.trim() || !pw) return msg('اكتب الاسم وكلمة المرور');
      const r = await DB.login(name, pw, $('#l-rem').checked);
      if (!r.ok) return msg(r.error);
      refreshNav(); location.hash = '#/student/me';
    };

    const fr = $('#f-reg', root);
    if (fr) fr.onsubmit = async e => {
      e.preventDefault();
      const pw = $('#r-pw').value;
      if (pw !== $('#r-pw2').value) return msg('كلمتا المرور غير متطابقتين');
      const ph = readPhone(root);
      const r = await DB.register({ name: $('#r-name').value, age: $('#r-age').value, guardian: $('#r-guard').value, cc: ph.cc, phone: ph.phone, password: pw });
      if (!r.ok) return msg(r.error);
      flash('تم إنشاء حسابك بنجاح 🎉 سجّل دخولك الآن', r.student.name);
      location.hash = '#/student/login';
    };

    const ff = $('#f-forgot', root);
    if (ff) {
      let last = null;
      ff.onsubmit = e => {
        e.preventDefault();
        const name = $('#f-name').value; const ph = readPhone(root);
        if (!name.trim() || !ph.phone.trim()) return msg('اكتب الاسم ورقم التليفون');
        const r = DB.requestReset(name, ph.cc, ph.phone);
        if (!r.ok) return msg(r.error);
        last = { name, cc: ph.cc, phone: ph.phone };
        ff.hidden = true; $('#sent', root).hidden = false;
      };
      $('#check', root).onclick = () => {
        const st = last && DB.resetStatus(last.name, last.cc, last.phone);
        if (st === 'approved') {
          try { sessionStorage.setItem('ta_reset_prefill', JSON.stringify(last)); } catch (e) { }
          location.hash = '#/student/reset';
        } else if (st === 'rejected') msg('اعتذرت الإدارة عن الطلب. تواصل مع الإدارة.', false, '#msg2');
        else msg('طلبك ما زال بانتظار موافقة الإدارة ⏳ جرّب بعد قليل.', true, '#msg2');
      };
    }

    const fx = $('#f-reset', root);
    if (fx) {
      try { const p = JSON.parse(sessionStorage.getItem('ta_reset_prefill') || 'null'); if (p) { $('#x-name').value = p.name; fillPhone(root, p.cc, p.phone); } } catch (e) { }
      fx.onsubmit = async e => {
        e.preventDefault();
        const pw = $('#x-pw').value;
        if (pw !== $('#x-pw2').value) return msg('كلمتا المرور غير متطابقتين');
        const ph = readPhone(root);
        const r = await DB.completeReset($('#x-name').value, ph.cc, ph.phone, pw);
        if (!r.ok) return msg(r.error);
        try { sessionStorage.removeItem('ta_reset_prefill'); } catch (e) { }
        flash('تم تغيير كلمة المرور بنجاح ✅ سجّل دخولك بكلمة المرور الجديدة', $('#x-name').value.trim());
        location.hash = '#/student/login';
      };
    }
  }

  function refreshNav() {
    const a = $('[data-nav="student"]'); if (!a) return;
    const s = DB.session();
    a.innerHTML = s ? '🧑‍🎓 ' + esc(s.name) : '🧑‍🎓 الطلاب';
  }

  return { render, bind, refreshNav };
})();
