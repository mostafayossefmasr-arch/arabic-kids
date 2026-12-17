/* =====================================================================
   db.js — طبقة البيانات المشتركة بين المنصة ولوحة التحكم
   ⚠️ النسخة الحالية تخزّن البيانات داخل المتصفح (localStorage) للتجربة.
   أي أن حسابات الطلاب ورسائل الإدارة تُحفظ على نفس الجهاز والمتصفح فقط.
   للاستخدام الحقيقي بين أجهزة مختلفة يلزم ربط خادم (مثل Firebase) بدل هذه الطبقة؛
   وكل ملفات المنصة تتعامل مع TA_DB فقط، فاستبدالها لا يغيّر بقية الكود.
   ===================================================================== */
const TA_DB = (function () {
  'use strict';
  const L = (typeof localStorage !== 'undefined') ? localStorage : null;
  const S = (typeof sessionStorage !== 'undefined') ? sessionStorage : null;
  const rd = (st, k, d) => { try { const v = st && st.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const wr = (st, k, v) => { try { if (!st) return false; st.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const rm = (st, k) => { try { st && st.removeItem(k); } catch (e) { } };

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
  const cleanName = s => String(s || '').trim().replace(/\s+/g, ' ');
  const normName = s => cleanName(s).toLowerCase();
  const digits = s => String(s || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, '').replace(/^0+/, '');

  async function hash(pw, salt) {
    const data = salt + ':' + pw;
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data));
      return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
    }
    let h = 5381; for (const ch of data) h = ((h << 5) + h + ch.charCodeAt(0)) >>> 0;
    return 'x' + h.toString(16);
  }

  /* ---------------- الطلاب ---------------- */
  const students = () => rd(L, 'ta_students', []);
  const saveStudents = v => wr(L, 'ta_students', v);

  async function register(p) {
    const name = cleanName(p.name);
    if (name.length < 2) return { ok: false, error: 'اكتب اسم الطالب' };
    const ph = digits(p.phone);
    if (ph.length < 6 || ph.length > 12) return { ok: false, error: 'رقم التليفون غير صحيح' };
    if (String(p.password || '').length < 4) return { ok: false, error: 'كلمة المرور قصيرة (٤ أحرف أو أرقام على الأقل)' };
    const list = students();
    if (list.some(s => normName(s.name) === normName(name))) return { ok: false, error: 'هذا الاسم مستخدم من قبل، أضف حرفًا أو رقمًا يميّز اسمك' };
    const salt = uid();
    const s = { id: uid(), name, age: p.age || '', guardian: cleanName(p.guardian), cc: p.cc, phone: ph, salt, hash: await hash(p.password, salt), created: Date.now() };
    list.push(s);
    if (!saveStudents(list)) return { ok: false, error: 'تعذّر الحفظ في المتصفح' };
    return { ok: true, student: s };
  }

  const session = () => rd(L, 'ta_session', null) || rd(S, 'ta_session', null);
  async function login(name, pw, remember) {
    const s = students().find(x => normName(x.name) === normName(name));
    if (!s || (await hash(pw || '', s.salt)) !== s.hash) return { ok: false, error: 'الاسم أو كلمة المرور غير صحيحة' };
    rm(L, 'ta_session'); rm(S, 'ta_session');
    wr(remember ? L : S, 'ta_session', { id: s.id, name: s.name });
    return { ok: true, student: { id: s.id, name: s.name } };
  }
  const logout = () => { rm(L, 'ta_session'); rm(S, 'ta_session'); };

  /* ---------------- نسيت كلمة المرور ---------------- */
  const resets = () => rd(L, 'ta_resets', []);
  const saveResets = v => wr(L, 'ta_resets', v);
  const matchStudent = (name, cc, phone) => students().find(s => normName(s.name) === normName(name) && s.cc === cc && s.phone === digits(phone));

  function requestReset(name, cc, phone) {
    const s = matchStudent(name, cc, phone);
    if (!s) return { ok: false, error: 'الاسم ورقم التليفون لا يطابقان أي حساب. تأكد من الاسم والدولة والرقم.' };
    const list = resets();
    if (!list.some(r => r.studentId === s.id && r.status === 'pending')) {
      list.push({ id: uid(), studentId: s.id, name: s.name, cc: s.cc, phone: s.phone, status: 'pending', created: Date.now() });
      saveResets(list);
    }
    return { ok: true };
  }
  function resetStatus(name, cc, phone) {
    const s = matchStudent(name, cc, phone);
    if (!s) return null;
    const mine = resets().filter(r => r.studentId === s.id).sort((a, b) => b.created - a.created);
    return mine.length ? mine[0].status : null;
  }
  async function completeReset(name, cc, phone, newPw) {
    const s = matchStudent(name, cc, phone);
    if (!s) return { ok: false, error: 'الاسم ورقم التليفون لا يطابقان أي حساب' };
    const list = resets();
    const req = list.find(r => r.studentId === s.id && r.status === 'approved');
    if (!req) return { ok: false, error: 'لم توافق الإدارة على طلبك بعد. حاول لاحقًا.' };
    if (String(newPw || '').length < 4) return { ok: false, error: 'كلمة المرور قصيرة (٤ أحرف أو أرقام على الأقل)' };
    const all = students(); const st = all.find(x => x.id === s.id);
    st.salt = uid(); st.hash = await hash(newPw, st.salt);
    saveStudents(all);
    req.status = 'done'; req.done = Date.now(); saveResets(list);
    return { ok: true };
  }

  /* ---------------- إدارة الطلاب والطلبات (للوحة التحكم) ---------------- */
  const deleteStudent = id => { saveStudents(students().filter(s => s.id !== id)); saveResets(resets().filter(r => r.studentId !== id)); rm(L, 'ta_stars_' + id); };
  async function setStudentPassword(id, pw) {
    if (String(pw || '').length < 4) return { ok: false, error: 'كلمة المرور قصيرة' };
    const all = students(); const st = all.find(x => x.id === id); if (!st) return { ok: false, error: 'الطالب غير موجود' };
    st.salt = uid(); st.hash = await hash(pw, st.salt); saveStudents(all); return { ok: true };
  }
  const setResetStatus = (id, status) => { const l = resets(); const r = l.find(x => x.id === id); if (r) { r.status = status; r.updated = Date.now(); saveResets(l); } };
  const deleteReset = id => saveResets(resets().filter(r => r.id !== id));

  /* ---------------- حساب الإدارة ---------------- */
  const adminAcc = () => rd(L, 'ta_admin', null);
  const adminExists = () => !!adminAcc();
  async function adminCreate(user, pw) {
    if (adminAcc()) return { ok: false, error: 'يوجد حساب إدارة بالفعل' };
    if (cleanName(user).length < 3) return { ok: false, error: 'اسم المستخدم قصير' };
    if (String(pw || '').length < 8) return { ok: false, error: 'كلمة المرور يجب ألا تقل عن ٨ أحرف' };
    const salt = uid();
    wr(L, 'ta_admin', { user: cleanName(user), salt, hash: await hash(pw, salt) });
    wr(S, 'ta_admin_session', { user: cleanName(user) });
    return { ok: true };
  }
  async function adminLogin(user, pw) {
    const a = adminAcc();
    if (!a || normName(user) !== normName(a.user) || (await hash(pw || '', a.salt)) !== a.hash) return { ok: false, error: 'اسم المستخدم أو كلمة المرور غير صحيحة' };
    wr(S, 'ta_admin_session', { user: a.user });
    return { ok: true };
  }
  const adminSession = () => rd(S, 'ta_admin_session', null);
  const adminLogout = () => rm(S, 'ta_admin_session');
  async function adminChangePassword(oldPw, newPw) {
    const a = adminAcc();
    if (!a || (await hash(oldPw || '', a.salt)) !== a.hash) return { ok: false, error: 'كلمة المرور الحالية غير صحيحة' };
    if (String(newPw || '').length < 8) return { ok: false, error: 'كلمة المرور الجديدة يجب ألا تقل عن ٨ أحرف' };
    a.salt = uid(); a.hash = await hash(newPw, a.salt); wr(L, 'ta_admin', a); return { ok: true };
  }

  /* ---------------- النجوم (لكل طالب على حدة) ---------------- */
  const starKey = () => { const s = session(); return 'ta_stars' + (s ? '_' + s.id : ''); };
  const getStarsMap = () => rd(L, starKey(), {});
  const saveStar = (id, n) => { const m = getStarsMap(); if ((m[id] || 0) < n) { m[id] = n; wr(L, starKey(), m); } };

  /* ---------------- نسخة عمل الأنشطة + إعدادات GitHub ---------------- */
  const getWorking = () => { const w = rd(L, 'ta_activities_working', null); return Array.isArray(w) && w.length ? w : null; };
  const setWorking = list => wr(L, 'ta_activities_working', list);
  const clearWorking = () => rm(L, 'ta_activities_working');
  /* قوائم أخرى (posters / tools / videos) + تتبّع ما لم يُنشر بعد */
  const getWorkingList = k => { const w = rd(L, 'ta_working_' + k, null); return Array.isArray(w) ? w : null; };
  const setWorkingList = (k, list) => wr(L, 'ta_working_' + k, list);
  const clearWorkingList = k => rm(L, 'ta_working_' + k);
  const dirtyKeys = () => rd(L, 'ta_dirty_keys', {});
  const markDirty = k => { const o = dirtyKeys(); o[k] = 1; wr(L, 'ta_dirty_keys', o); };
  const clearDirty = () => rm(L, 'ta_dirty_keys');
  const ghGet = () => rd(L, 'ta_gh', { owner: '', repo: '', branch: 'main', token: '', lastPublish: 0 });
  const ghSet = v => wr(L, 'ta_gh', v);

  return {
    esc, uid, digits,
    register, login, logout, session,
    requestReset, resetStatus, completeReset,
    students, deleteStudent, setStudentPassword, resets, setResetStatus, deleteReset,
    adminExists, adminCreate, adminLogin, adminSession, adminLogout, adminChangePassword,
    getStarsMap, saveStar,
    getWorking, setWorking, clearWorking, getWorkingList, setWorkingList, clearWorkingList, dirtyKeys, markDirty, clearDirty, ghGet, ghSet,
  };
})();
