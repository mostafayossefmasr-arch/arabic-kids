/* app.js — التنقل + محرك الأنشطة التفاعلية */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const app = $('#app');

  const PRAISE = ['أحسنت! 🌟', 'رائع جدًا! 🎉', 'ممتاز يا بطل! 👏', 'عمل جميل! ⭐', 'برافو! 🥳'];
  const RETRY = ['حاول مرة أخرى 💪', 'قريب جدًا! جرّب ثانية 😊', 'لا بأس، أنت تستطيع! 🌈'];
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const shuffle = a => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };

  /* ---------- تخزين محلي (التفضيلات والنجوم) ---------- */
  const prefs = {
    get(k, d) { try { const v = localStorage.getItem('ta_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('ta_' + k, JSON.stringify(v)); } catch (e) { } },
  };
  const getStars = id => TA_DB.getStarsMap()[id] || 0;
  const saveStars = (id, n) => TA_DB.saveStar(id, n);

  /* ---------- المؤثرات الصوتية: ضع الملفات داخل مجلد sounds/ (correct / wrong / click / win بصيغة mp3) ---------- */
  function sfx(name) {
    try { const a = new Audio('sounds/' + name + '.mp3'); a.volume = 0.6; const p = a.play(); if (p && p.catch) p.catch(() => { }); } catch (e) { }
  }
  const starsHTML = n => '⭐'.repeat(n) + '<span style="opacity:.3">★</span>'.repeat(3 - n);

  /* ---------- القراءة الصوتية ---------- */
  let autoRead = prefs.get('auto', false);
  function speak(t) {
    if (!('speechSynthesis' in window)) return;
    const clean = String(t).replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}←+]/gu, ' ').replace(/\s+/g, ' ').trim();
    if (!clean) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = 'ar-SA'; u.rate = 0.85;
    speechSynthesis.speak(u);
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-say]');
    if (b) speak(b.dataset.say);
  });

  /* ---------- أدوات المساعدة في الرأس ---------- */
  const btnAuto = $('#btn-auto'), btnFont = $('#btn-font');
  function applyPrefs() {
    document.body.dataset.font = prefs.get('font', 0);
    btnAuto.setAttribute('aria-pressed', autoRead);
  }
  btnAuto.onclick = () => { autoRead = !autoRead; prefs.set('auto', autoRead); applyPrefs(); if (autoRead) speak('تم تشغيل القراءة التلقائية'); else speechSynthesis.cancel(); };
  btnFont.onclick = () => { prefs.set('font', (prefs.get('font', 0) + 1) % 3); applyPrefs(); };
  applyPrefs();

  /* ---------- التذييل ---------- */
  $('#year').textContent = new Date().getFullYear();
  $('#social').innerHTML = SOCIAL.map(s =>
    `<a href="${s.url}" target="_blank" rel="noopener" aria-label="${s.name}" title="${s.name}" style="--bc:${s.color}"><i class="${s.icon}"></i></a>`).join('');

  /* ---------- مساعدات العرض ---------- */
  const catOf = id => CATEGORIES.find(c => c.id === id);
  const actsOf = id => ACTIVITIES.filter(a => a.cat === id);

  const actCard = a => {
    const c = catOf(a.cat);
    return `<a class="act-card" style="--c:${c.color}" href="#/activity/${a.id}">
      <span class="act-icon">${a.icon}</span><h3>${a.title}</h3><p>${a.desc}</p>
      <div class="meta"><span class="pill">${a.age}</span><span class="stars" title="نجومك">${starsHTML(getStars(a.id))}</span></div></a>`;
  };
  const catCard = c => `<a class="cat-card" style="--c:${c.color}" href="#/cat/${c.id}">
      <span class="big">${c.icon}</span><h3>${c.title}</h3><small>${actsOf(c.id).length} أنشطة</small></a>`;
  const posterCard = p => `<article class="poster" style="--c:${p.color}">
      <div class="poster-img">${p.image ? `<img src="${p.image}" alt="${p.title}" loading="lazy">` : p.emoji}</div>
      <div class="poster-body"><h3>${p.title}</h3><p>${p.desc}</p>
      ${p.image ? `<a class="btn alt" style="padding:6px 16px;font-size:.9em" href="${p.image}" target="_blank" rel="noopener" download>عرض / تحميل</a>` : '<span class="pill">قريبًا</span>'}</div></article>`;
  const toolCard = t => {
    const soon = t.badge === 'soon' || !t.link;
    return `<article class="tool" style="--c:${t.color}">
      <div class="tool-ic">${t.cover ? `<img src="${t.cover}" alt="" loading="lazy">` : t.emoji}</div>
      <div><h3>${t.title}${t.badge === 'new' ? ' <span class="pill new">جديد ✨</span>' : ''}</h3><p>${t.desc}</p><span class="pill" style="--c:${t.color}">${t.kind}</span>
      ${soon ? '<span class="pill">قريبًا</span>' : `<a class="btn green" style="padding:5px 16px;font-size:.9em" href="${t.link}" target="_blank" rel="noopener">فتح / تحميل</a>`}</div></article>`;
  };

  /* ---------- الفيديوهات (روابط يوتيوب) ---------- */
  let VIDEOS = [];
  const ytId = u => { const m = String(u || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtube-nocookie\.com\/embed\/)([\w-]{11})/); return m ? m[1] : ''; };
  const videoCard = v => {
    const id = v.id || ytId(v.url), e = TA_DB.esc;
    if (!id) return '';
    const thumb = v.thumb || `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
    return `<a class="video" href="https://www.youtube.com/watch?v=${e(id)}" target="_blank" rel="noopener" aria-label="مشاهدة الفيديو: ${e(v.title)}">
      <div class="video-thumb"><img src="${e(thumb)}" alt="" loading="lazy" onerror="this.remove()"><span class="play" aria-hidden="true">▶</span></div>
      <h3>${e(v.title)}</h3></a>`;
  };

  /* صورة من المكتبة أو إيموجي: إن كانت القيمة مسار صورة تُعرض كصورة */
  const vis = v => /\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(String(v || '')) ? `<img class="vis-img" src="${TA_DB.esc(v)}" alt="">` : v;
  const head = (title, sub, link, linkText) => `<div class="section-head"><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${link ? `<a class="more" href="${link}">${linkText} ←</a>` : ''}</div>`;

  /* ---------- الصفحات ---------- */
  const views = {
    home() {
      return `
      <section class="hero">
        <div>
          <h1>تعلّم بالمرح مع <span>تعليم الطفل العربي</span></h1>
          <p>منصة عربية بأنشطة تفاعلية بسيطة وممتعة للأطفال من ٥ إلى ١٢ سنة، ومناسبة لذوي صعوبات التعلم: خطوات صغيرة، تشجيع دائم، وقراءة صوتية.</p>
          <div class="hero-btns"><a class="btn" href="#/activities">🚀 ابدأ اللعب والتعلّم</a><a class="btn alt" href="#/posters">🖼️ البوسترات</a></div>
        </div>
        <div class="hero-art" aria-hidden="true"><span>🔤</span><span>🔢</span><span>🎨</span><span>🧩</span><span>📖</span><span>💬</span></div>
      </section>
      <div class="container">
        <section class="section">${head('مجالات التعلّم', 'اختر المجال الذي تحب أن تبدأ به')}<div class="cat-grid">${CATEGORIES.map(catCard).join('')}</div></section>
        <section class="section">${head('أنشطة مقترحة', 'ابدأ من هنا', '#/activities', 'كل الأنشطة')}<div class="act-grid">${['ar-first-letter', 'math-count', 'cn-colors', 'st-honest-rabbit'].map(id => actCard(ACTIVITIES.find(a => a.id === id))).join('')}</div></section>
        <section class="section">${head('بوسترات تعليمية', 'للمشاهدة والطباعة', '#/posters', 'المزيد')}<div class="poster-grid">${POSTERS.slice(0, 4).map(posterCard).join('')}</div></section>
        <section class="section">${head('أدوات وكتب', 'مواد مساعدة للأهل والمعلمين', '#/tools', 'المزيد')}<div class="tool-grid">${TOOLS.slice(0, 3).map(toolCard).join('')}</div></section>
        <section class="section">${head('لماذا تناسب المنصة كل طفل؟')}
          <div class="about">
            <div><b>🐢</b><h4>خطوات صغيرة</h4><p>أسئلة قصيرة وواضحة، دون ضغط وقت أو درجات مخيفة.</p></div>
            <div><b>🔊</b><h4>قراءة صوتية</h4><p>سماعة بجانب كل سؤال، وقراءة تلقائية اختيارية من أعلى الصفحة.</p></div>
            <div><b>🌈</b><h4>تشجيع دائم</h4><p>الخطأ فرصة للمحاولة من جديد، والنجوم تُحفظ لتشجيع الطفل.</p></div>
            <div><b>🔠</b><h4>خط كبير وواضح</h4><p>أزرار كبيرة وألوان هادئة مع إمكانية تكبير الخط.</p></div>
          </div></section>
      </div>`;
    },

    activities() {
      return `<div class="container"><div class="page-title"><div class="badge">🎮</div><div><h1>كل الأنشطة</h1><p>اختر نشاطًا وابدأ المرح</p></div></div>` +
        CATEGORIES.map(c => `<section class="cat-block" style="--c:${c.color}"><h2><i></i>${c.icon} ${c.title}</h2><div class="act-grid">${actsOf(c.id).map(actCard).join('')}</div></section>`).join('') + '</div>';
    },

    cat(id) {
      const c = catOf(id); if (!c) return views.notFound();
      const list = actsOf(id);
      return `<div class="container"><a class="crumbs" style="display:inline-block" href="#/activities">← كل الأنشطة</a>
        <div class="page-title" style="--c:${c.color}"><div class="badge">${c.icon}</div><div><h1>${c.title}</h1><p>${c.desc}</p></div></div>
        <section class="section">${list.length ? `<div class="act-grid">${list.map(actCard).join('')}</div>` : '<div class="empty">سيتم إضافة أنشطة هذا المجال قريبًا 🌱</div>'}</section></div>`;
    },

    posters() {
      return `<div class="container"><div class="page-title"><div class="badge">🖼️</div><div><h1>بوسترات تعليمية</h1><p>اعرضها أو حمّلها واطبعها</p></div></div>
        <section class="section">${POSTERS.length ? `<div class="poster-grid">${POSTERS.map(posterCard).join('')}</div>` : '<div class="empty">سيتم إضافة البوسترات قريبًا 🌱</div>'}</section>
        ${VIDEOS.length ? `<section class="section" id="videos">${head('🎬 فيديوهات تعليمية', 'اضغط على الفيديو لمشاهدته على يوتيوب')}<div class="video-grid">${VIDEOS.map(videoCard).join('')}</div></section>` : ''}</div>`;
    },

    tools() {
      return `<div class="container"><div class="page-title"><div class="badge">🧰</div><div><h1>الأدوات والكتب التعليمية</h1><p>مواد مساعدة للأطفال والأهل والمعلمين</p></div></div>
        <section class="section"><div class="tool-grid">${TOOLS.map(toolCard).join('')}</div></section></div>`;
    },

    notFound() {
      return `<div class="container"><div class="empty" style="margin-top:40px"><h2>🤔 لم نجد هذه الصفحة</h2><a class="btn" href="#/">العودة للرئيسية</a></div></div>`;
    },
  };

  /* ---------- محرك الأنشطة ---------- */
  function buildSteps(act) {
    if (act.type === 'choice') return act.items.map(d => ({ kind: 'choice', ...d }));
    if (act.type === 'order') return act.items.map(d => ({ kind: 'order', ...d }));
    if (act.type === 'match') return [{ kind: 'match', pairs: act.pairs }];
    if (act.type === 'story') return [...act.pages.map((d, i) => ({ kind: 'page', n: i, total: act.pages.length, hasQuiz: !!(act.quiz && act.quiz.length), ...d })), ...(act.quiz || []).map(d => ({ kind: 'choice', ...d }))];
    return [];
  }

  /* ---------- نشاط جاهز (مجلد مرفوع): يُعرض داخل إطار ---------- */
  let customMsg = null;
  function stopCustom() { if (customMsg) { window.removeEventListener('message', customMsg); customMsg = null; } }
  function customView(act) {
    const cat = catOf(act.cat);
    const raw = String(act.path || '');
    const src = (/^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.startsWith('//') || raw.includes('..')) ? '' : raw;
    const e = TA_DB.esc;
    app.innerHTML = `<div class="container player" style="--c:${cat.color}">
      <div class="player-top"><a class="back" href="#/cat/${cat.id}">← ${cat.title}</a><h1>${e(act.icon)} ${e(act.title)}</h1></div>
      <p class="instruction"><button class="speak" data-say="${e(act.instruction)}" aria-label="استمع">🔊</button><span>${e(act.instruction)}</span></p>
      ${src ? `<div class="custom-wrap"><iframe id="cf" class="custom-frame" src="${e(src)}" title="${e(act.title)}" allow="autoplay; fullscreen" allowfullscreen></iframe></div>` : '<div class="empty">تعذّر تحميل هذا النشاط (المسار غير صحيح).</div>'}
      <div class="custom-bar">
        <button class="btn alt" id="fs" type="button">⛶ ملء الشاشة</button>
        ${src ? `<a class="btn alt" href="${e(src)}" target="_blank" rel="noopener">↗ فتح في صفحة مستقلة</a>` : ''}
        <button class="btn green" id="done" type="button">✅ أنهيت النشاط</button>
      </div><div class="feedback" id="fb" style="text-align:center"></div></div>`;
    const fr = $('#cf');
    const complete = n => {
      saveStars(act.id, n); sfx('win'); confetti();
      const f = $('#fb'); if (f) { f.className = 'feedback good'; f.style.textAlign = 'center'; f.textContent = 'أحسنت! حصلت على ' + '⭐'.repeat(n); }
    };
    $('#done').onclick = () => complete(3);
    $('#fs').onclick = () => { if (fr && fr.requestFullscreen) fr.requestFullscreen(); };
    stopCustom();
    /* يمكن لنشاطك إبلاغ المنصة بالنهاية:  parent.postMessage({type:'ta-complete', stars:3}, '*') */
    customMsg = ev => {
      if (!fr || ev.source !== fr.contentWindow || !ev.data || ev.data.type !== 'ta-complete') return;
      complete(Math.min(3, Math.max(1, parseInt(ev.data.stars, 10) || 3)));
    };
    window.addEventListener('message', customMsg);
  }

  function playerView(act) {
    if (act.type === 'custom') return customView(act);
    const cat = catOf(act.cat);
    const steps = buildSteps(act);
    const countable = steps.filter(s => s.kind !== 'page').length;
    let idx = 0, good = 0;

    app.innerHTML = `<div class="container player" style="--c:${cat.color}">
      <div class="player-top"><a class="back" href="#/cat/${cat.id}">← ${cat.title}</a><h1>${act.icon} ${act.title}</h1><div class="progress" aria-hidden="true"><span id="bar"></span></div></div>
      <p class="instruction"><button class="speak" data-say="${act.instruction}" aria-label="استمع">🔊</button><span>${act.instruction}</span></p>
      <div id="stage" class="stage" aria-live="polite"></div></div>`;
    const stage = $('#stage'), bar = $('#bar');

    const say = t => { if (autoRead) speak(t); };
    const fb = (txt, ok) => { const f = $('#fb'); if (f) { f.textContent = txt; f.className = 'feedback' + (ok ? ' good' : ''); } };
    const next = () => { idx++; show(); };

    function show() {
      bar.style.width = (idx / steps.length * 100) + '%';
      if (idx >= steps.length) return finish();
      const s = steps[idx];
      ({ choice: showChoice, order: showOrder, match: showMatch, page: showPage })[s.kind](s);
    }

    /* اختيار من متعدد */
    function showChoice(s) {
      stage.innerHTML = `<div class="card"><div class="qtext"><span>${s.q}</span><button class="speak" data-say="${s.q}" aria-label="استمع للسؤال">🔊</button></div>
        ${s.visual ? `<div class="visual">${vis(s.visual)}</div>` : ''}
        <div class="options">${s.options.map((o, i) => `<button class="opt" data-i="${i}">${o}</button>`).join('')}</div><div class="feedback" id="fb"></div></div>`;
      say(s.q);
      let missed = false;
      $$('.opt', stage).forEach(b => b.onclick = () => {
        speak(b.textContent);
        if (+b.dataset.i === s.answer) {
          b.classList.add('right'); $$('.opt', stage).forEach(x => x.disabled = true); sfx('correct');
          if (!missed) good++;
          const p = pick(PRAISE); fb(p, true); setTimeout(() => speak(p), 700); setTimeout(next, 1700);
        } else {
          missed = true; b.classList.add('wrong', 'shake'); b.disabled = true; fb(pick(RETRY)); sfx('wrong');
        }
      });
    }

    /* ترتيب / تكوين */
    function showOrder(s) {
      let missed = false; const placed = [];
      let pool = shuffle(s.tokens.map((t, i) => ({ t, id: i })));
      if (s.tokens.length > 1 && pool.every((p, i) => p.t === s.tokens[i])) pool.reverse();
      function draw() {
        const done = placed.length === s.tokens.length;
        stage.innerHTML = `<div class="card"><div class="qtext"><span>${s.prompt}</span><button class="speak" data-say="${s.prompt}" aria-label="استمع">🔊</button></div>
          ${s.visual ? `<div class="visual">${vis(s.visual)}</div>` : ''}
          <div class="slots">${s.tokens.map((t, i) => `<div class="slot ${placed[i] !== undefined ? 'filled' : ''}">${placed[i] !== undefined ? placed[i] : ''}</div>`).join('')}</div>
          ${done ? `<div class="joined">${placed.join(s.join)}</div>` : `<div class="pool">${pool.map(p => `<button class="tok" data-id="${p.id}">${p.t}</button>`).join('')}</div>`}
          <div class="feedback ${done ? 'good' : ''}" id="fb">${done ? pick(PRAISE) : ''}</div></div>`;
        if (done) { if (!missed) good++; setTimeout(() => speak(placed.join(s.join === ' ← ' ? '، ثم ' : ' ')), 500); setTimeout(next, 2600); return; }
        $$('.tok', stage).forEach(b => b.onclick = () => {
          const id = +b.dataset.id;
          const tok = pool.find(p => p.id === id);
          if (tok.t === s.tokens[placed.length]) { placed.push(tok.t); pool = pool.filter(p => p.id !== id); speak(tok.t); sfx('click'); draw(); }
          else { missed = true; b.classList.add('shake'); fb(pick(RETRY)); setTimeout(() => b.classList.remove('shake'), 450); }
        });
      }
      say(s.prompt); draw();
    }

    /* توصيل */
    function showMatch(s) {
      const rights = shuffle(s.pairs.map((p, i) => ({ b: p.b, i })));
      let sel = null, mistakes = 0; const done = new Set();
      stage.innerHTML = `<div class="card"><div class="match">
        <div class="match-col">${s.pairs.map((p, i) => `<button class="match-btn" data-l="${i}">${vis(p.a)}</button>`).join('')}</div>
        <div class="match-col">${rights.map(r => `<button class="match-btn" data-r="${r.i}">${r.b}</button>`).join('')}</div></div><div class="feedback" id="fb"></div></div>`;
      $$('[data-l]', stage).forEach(b => b.onclick = () => {
        $$('[data-l]', stage).forEach(x => x.classList.remove('sel')); b.classList.add('sel'); sel = +b.dataset.l; fb('');
      });
      $$('[data-r]', stage).forEach(b => b.onclick = () => {
        speak(b.textContent);
        if (sel === null) { fb('اضغط على الصورة أولًا 👈'); return; }
        if (+b.dataset.r === sel) {
          const l = $(`[data-l="${sel}"]`, stage);
          [l, b].forEach(x => { x.classList.remove('sel'); x.classList.add('done'); x.disabled = true; });
          done.add(sel); sel = null; fb(pick(PRAISE), true);
          if (done.size === s.pairs.length) { if (mistakes <= 1) good++; setTimeout(next, 1700); }
        } else { mistakes++; b.classList.add('shake'); fb(pick(RETRY)); setTimeout(() => b.classList.remove('shake'), 450); }
      });
    }

    /* صفحة قصة */
    function showPage(s) {
      const last = s.n === s.total - 1;
      stage.innerHTML = `<div class="card page-card"><div class="visual">${vis(s.emoji)}</div>
        <p class="story-text">${s.text}</p>
        <div class="story-nav">
          <button class="btn alt" id="prev" ${s.n === 0 ? 'disabled' : ''}>→ السابقة</button>
          <button class="speak" data-say="${s.text}" style="width:56px;height:56px" aria-label="استمع">🔊</button>
          <button class="btn" id="nxt">${last ? (s.hasQuiz ? 'هيا نجيب عن الأسئلة ✨' : 'انتهت القصة 🎉') : 'التالية ←'}</button>
        </div>
        <div class="dots">${Array.from({ length: s.total }, (_, i) => `<i class="${i === s.n ? 'on' : ''}"></i>`).join('')}</div></div>`;
      say(s.text);
      $('#nxt').onclick = next;
      $('#prev').onclick = () => { idx--; show(); };
    }

    /* النهاية */
    function finish() {
      const ratio = countable ? good / countable : 1;
      const n = ratio >= 0.8 ? 3 : ratio >= 0.5 ? 2 : 1;
      saveStars(act.id, n);
      const msg = n === 3 ? 'أنت بطل حقيقي!' : n === 2 ? 'عمل رائع، استمر!' : 'بداية جميلة، جرّب مرة أخرى!';
      const nextAct = ACTIVITIES[(ACTIVITIES.indexOf(act) + 1) % ACTIVITIES.length];
      stage.innerHTML = `<div class="card finish"><h2>🎉 ${msg}</h2><div class="big-stars">${starsHTML(n)}</div>
        <p>أنهيت نشاط «${act.title}»</p>
        <div class="btns"><button class="btn green" id="again">🔁 العب مرة أخرى</button>
        <a class="btn" href="#/activity/${nextAct.id}">النشاط التالي ←</a><a class="btn alt" href="#/cat/${cat.id}">كل أنشطة ${cat.title}</a></div></div>`;
      $('#again').onclick = () => { idx = 0; good = 0; show(); };
      speak(msg); sfx('win');
      confetti();
    }
    show();
  }

  function confetti() {
    const e = ['🎉', '⭐', '🎈', '✨', '🌟', '🎊'];
    for (let i = 0; i < 26; i++) {
      const s = document.createElement('span'); s.className = 'confetti'; s.textContent = e[i % e.length];
      s.style.left = Math.random() * 100 + 'vw'; s.style.animationDuration = 2.4 + Math.random() * 2.2 + 's'; s.style.animationDelay = Math.random() * .6 + 's';
      document.body.appendChild(s); setTimeout(() => s.remove(), 5500);
    }
  }

  /* ---------- التوجيه ---------- */
  function route() {
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    stopCustom();
    const [, page, arg] = (location.hash.slice(1) || '/').split('/');
    let key = 'home';
    if (page === 'activity') {
      const act = ACTIVITIES.find(a => a.id === arg);
      if (!act) app.innerHTML = views.notFound(); else { playerView(act); key = 'activities'; }
    } else if (page === 'cat') { app.innerHTML = views.cat(arg); key = 'activities'; }
    else if (page === 'activities') { app.innerHTML = views.activities(); key = 'activities'; }
    else if (page === 'posters') { app.innerHTML = views.posters(); key = 'posters'; }
    else if (page === 'tools') { app.innerHTML = views.tools(); key = 'tools'; }
    else if (page === 'student') { app.innerHTML = StudentUI.render(arg); StudentUI.bind(app, arg); key = 'student'; }
    else if (!page) app.innerHTML = views.home();
    else app.innerHTML = views.notFound();
    $$('.nav a').forEach(a => a.classList.toggle('active', a.dataset.nav === key));
    StudentUI.refreshNav();
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);

  /* تحميل الأنشطة: نسخة المعاينة (لوحة التحكم) ← content/activities.json المنشور ← data.js */
  /* القوائم الأخرى (بوسترات / أدوات وكتب / فيديوهات): نسخة المعاينة ← content/*.json ← data.js
     هنا تُقبل القائمة الفارغة أيضًا، حتى يمكن حذف كل العناصر */
  async function loadList(key, target, allowEmpty) {
    const swap = list => target.splice(0, target.length, ...list);
    const w = key === 'activities' ? TA_DB.getWorking() : TA_DB.getWorkingList(key);
    if (w) return swap(w);
    try {
      const r = await fetch('content/' + key + '.json', { cache: 'no-store' });
      if (r.ok) { const j = await r.json(); if (Array.isArray(j) && (allowEmpty || j.length)) swap(j); }
    } catch (e) { /* نستخدم الافتراضي */ }
  }
  async function loadContent() {
    await Promise.all([loadList('activities', ACTIVITIES, false), loadList('posters', POSTERS, true), loadList('tools', TOOLS, true), loadList('videos', VIDEOS, true)]);
  }
  loadContent().then(route, route);
})();
