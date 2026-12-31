// netlify/functions/share.mjs
// روابط مشاركة مؤقتة (عرض فقط): إنشاء · تحقق · تمديد · إيقاف · حذف
// التخزين: Netlify Blobs (متجر "reef-shares") · مفتاح الإدارة: SHARE_ADMIN_KEY (سري في إعدادات Netlify)
import { getStore } from "@netlify/blobs";
import crypto from "node:crypto";
import zlib from "node:zlib";
import SA_REG from "../lib/sa-regions.mjs";
import AUTH from "../lib/auth.cjs";

const J = (code, obj) => new Response(JSON.stringify(obj), { status: code, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const store = () => globalThis.__REEF_SHARE_STORE || getStore({ name: "reef-shares", consistency: "strong" });
// نشاط الزوار (الجلسة الحالية + الشاشات) في متجر مستقل: لا يكتب فوق سجل الرابط فلا تضيع المشاهدات عند تزامن الطلبات
const actStore = () => globalThis.__REEF_ACT_STORE || getStore({ name: "reef-share-act", consistency: "strong" });
// الزيارات الميدانية: متجر مستقل · كل زيارة مفتاح fv_<id>
const tdrStore = () => globalThis.__REEF_TDR_STORE || getStore({ name: "reef-tdr", consistency: "strong" });
const fvStore = () => globalThis.__REEF_FV_STORE || getStore({ name: "reef-visits", consistency: "strong" });
const mcStore = () => globalThis.__REEF_MC_STORE || getStore({ name: "reef-media", consistency: "strong" });
const tkStore = () => globalThis.__REEF_TK_STORE || getStore({ name: "reef-tasks", consistency: "strong" });
/* المهام اليومية: يوم بتوقيت السعودية (UTC+3) */
const tkDay = (t) => new Date((t || Date.now()) + 3 * 36e5).toISOString().slice(0, 10);
const tkDOk = (x) => /^\d{4}-\d{2}-\d{2}$/.test(String(x || "")) && !isNaN(Date.parse(x));
function tkItems(A) { return (Array.isArray(A) ? A : []).slice(0, 40).map(x => { x = x || {}; const t = clean(x.t, 300); if (!t) return null; const st = ["todo", "doing", "done"].includes(x.st) ? x.st : "todo";
  return { id: /^[A-Za-z0-9]{4,16}$/.test(String(x.id || "")) ? String(x.id) : crypto.randomBytes(4).toString("hex"), t, st, nt: clean(x.nt, 300), p: clean(x.p, 40) }; }).filter(Boolean); }
async function tkRange(F, from, n, sid) { const days = new Set(); const b = Date.parse(from); for (let i = 0; i < n; i++) days.add(new Date(b + i * 864e5).toISOString().slice(0, 10));
  const { blobs } = await F.list({ prefix: sid ? "d_" + sid + "_" : "d_" });
  const ks = (blobs || []).map(x => x.key).filter(k => { const m = k.match(/_(\d{4})(\d{2})(\d{2})$/); return m && days.has(m[1] + "-" + m[2] + "-" + m[3]); });
  return (await Promise.all(ks.map(k => F.get(k, { type: "json" }).catch(() => null)))).filter(Boolean); }
/* ===== قائمة المتابعة: نقاط ثابتة يومية/أسبوعية/شهرية لكل مشروع + نقاط يضيفها الموظف =====
   c_<sid>       إعداد الموظف { prj:[{c,ad}], pts:[{id,t,f,p,ad,del}] }
   m_<sid>_<YYYYMM> علامات الشهر { "<مشروع>|<نقطة>|<فترة>": { s:1 تم | 0 لم يتم, n: ملاحظة, p:[صور], at } }
   a_<sid>       «لا يتطلب» لكل مشروع ونقطة { "<مشروع>|<نقطة>": [[من، إلى)] } تستمر حتى تُسجَّل حالة أخرى
   الفترة: اليوم نفسه، أو أول يوم في الأسبوع (الأحد)، أو YYYY-MM · المعرّفات مطابقة لـ TKC_PTS في الصفحة */
const TKC_F = { v1: "d", v2: "d", v3: "d", v4: "d", v5: "d", w1: "w", w2: "w", w3: "w", m1: "m", m2: "m", m3: "m", m4: "m", m5: "m", m6: "m", m7: "m", n1: "n", ph: "d" }; /* ph: صور عامة لليوم */
const tkcWk = (day) => new Date(Date.parse(day) - new Date(Date.parse(day)).getUTCDay() * 864e5).toISOString().slice(0, 10);
const tkcCfg = async (F, sid) => { const [c, na] = await Promise.all(["c_", "a_"].map(k => F.get(k + sid, { type: "json" }).catch(() => null).then(x => x || {}))); return { prj: Array.isArray(c.prj) ? c.prj : [], pts: Array.isArray(c.pts) ? c.pts : [], na }; };
/* مطابقة لـ _tkcNaPut في الصفحة. ترجع true عند حدوث تغيير */
function tkcNaPut(na, k, per, s) { const R = Object.hasOwn(na, k) ? na[k] : [], cov = (r) => per >= r[0] && (!r[1] || per < r[1]), on = R.some(cov), l = R[R.length - 1];
  if (s === 2) { if (on) return false; if (l && l[1] === per) l[1] = ""; else R.push([per, ""]); na[k] = R.slice(-30); return true; }
  if (!on) return false; const Q = R.map(r => cov(r) ? [r[0], per] : r).filter(r => !r[1] || r[0] < r[1]); if (Q.length) na[k] = Q; else delete na[k]; return true; }
/* هل الفترة صالحة للتسجيل اليوم؟ لا مستقبل، ولا أقدم من أسبوعين على نهايتها */
function tkcPer(f, per, today) { const old = (d) => (Date.parse(today) - Date.parse(d)) / 864e5 > 14;
  if (f === "m") { if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(per) || per > today.slice(0, 7)) return false; const e = new Date(Date.UTC(+per.slice(0, 4), +per.slice(5), 0)).toISOString().slice(0, 10); return !old(e); }
  if (!tkDOk(per) || per > today) return false; if (f === "d") return !old(per);
  return tkcWk(per) === per && !old(new Date(Date.parse(per) + 6 * 864e5).toISOString().slice(0, 10)); }
const tkcMonths = (A) => [...new Set((Array.isArray(A) ? A : []).map(String).filter(x => /^\d{6}$/.test(x)))].slice(0, 4);
const _url = (u) => { u = String(u || "").trim(); return /^https:\/\/res\.cloudinary\.com\/[A-Za-z0-9_-]+\/image\/upload\/[^\s"'<>]{1,400}$/.test(u) ? u : ""; };
function dkHash(k) { k = String(k || ""); return /^[A-Za-z0-9]{24,64}$/.test(k) ? crypto.createHash("sha256").update("fvdk:" + k).digest("hex") : ""; }
function cleanVisit(v, prev) { v = v && typeof v === "object" ? v : {}; const L = (x, n) => clean(x, n).replace(/\s+/g, " "), T = (x, n) => String(x == null ? "" : x).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f<>]/g, " ").trim().slice(0, n);
  const o = { code: L(v.code, 30), name: L(v.name, 200), sector: L(v.sector, 60), region: L(v.region, 80), date: L(v.date, 20), time: L(v.time, 10), timeTo: L(v.timeTo, 10), headline: L(v.headline, 160), objectives: T(v.objectives, 1200), directives: T(v.directives, 2000), needs: T(v.needs, 1500), approver: L(v.approver, 80), approverRole: L(v.approverRole, 80), imp: L(v.imp, 60), cover: _url(v.cover), plan: !!v.plan, planNote: T(v.planNote, 800), by: L(v.by, 80), role: L(v.role, 80), org: L(v.org, 120),
    purpose: L(v.purpose, 80), attendees: T(v.attendees, 600), observed: Math.max(0, Math.min(100, +v.observed || 0)) || null, works: T(v.works, 2500), notes: T(v.notes, 2500), quality: L(v.quality, 30),
    safety: L(v.safety, 30), safetyNote: T(v.safetyNote, 1200), issues: T(v.issues, 2000), rating: L(v.rating, 30), weather: L(v.weather, 40), workers: Math.max(0, Math.min(5000, parseInt(v.workers, 10) || 0)) || null,
    recs: (Array.isArray(v.recs) ? v.recs : []).slice(0, 15).map(r => ({ a: T(r && r.a, 400), who: L(r && r.who, 80), when: L(r && r.when, 40) })).filter(r => r.a),
    photos: (Array.isArray(v.photos) ? v.photos : []).slice(0, 30).map(p => { const o = { u: _url(p && p.u), c: T(p && p.c, 400) }; const t = T(p && p.t, 8); if (/^\d{1,2}:\d{2}$/.test(t)) o.t = t; const g = T(p && p.g, 40); if (/^-?\d{1,3}\.\d+,-?\d{1,3}\.\d+$/.test(g)) o.g = g; return o; }).filter(p => p.u),
    visitors: (Array.isArray(v.visitors) ? v.visitors : []).slice(0, 12).map(x => ({ n: L(x && x.n, 80), r: L(x && x.r, 80) })).filter(x => x.n) };
  if (o.visitors.length) { o.by = o.visitors.map(x => x.n).join("، "); if (!o.role) o.role = o.visitors[0].r || ""; }
  if (!o.code && !o.name) return null; return Object.assign({}, prev || {}, o); }
// الحضور: متجر مستقل · ملف الشخص p_<فريق>_<بصمة الاسم> (الصورة المرجعية + بصمة الوجه) · سجل r_<يوم>_<وقت>_<عشوائي>
const pickStore = () => globalThis.__REEF_PICK_STORE || getStore({ name: "reef-picks", consistency: "strong" });
const attStore = () => globalThis.__REEF_ATT_STORE || getStore({ name: "reef-att", consistency: "strong" });
/* الجهات قابلة للتعديل من صفحة الإدارة (المتجر: ents) — office: مبنى ثابت · project: موقع المشروع الذي يختاره عند أول تسجيل */
/* نطاق الاستشاري الافتراضي 20 كم حول المشروع ويُعدَّل من إعدادات الجهة. rv=3: نطاق محفوظ بعد هذا التعديل · الافتراضيات القديمة (200 م ثم 30 كم) تتحول إلى 20 كم */
const ATT_PRJ_R = 20000, ATT_PRJ_MAX = 100000, ATT_OFF_R = 5000;
const attR = (x) => x.kind === "project" ? (x.rv === 3 || (x.rv === 2 && x.r !== 30000) ? x.r : ATT_PRJ_R) : x.r;
const attKm = (m) => m >= 1000 ? (Math.round(m / 100) / 10) + " كم" : m + " م";
const ATT_DEF = [{ g: 1, name: "إدارة المشاريع", kind: "office", r: 100, ll: null }, { g: 2, name: "المنظور الشامل", kind: "project", r: 20000, ll: null }, { g: 3, name: "مدارات", kind: "project", r: 20000, ll: null }];
/* الدوام لكل جهة: بداية ونهاية (توقيت الرياض) · فترة سماح للتأخير بالدقائق · أيام العمل (0=الأحد … 6=السبت) */
const ATT_SCH = { start: "08:00", end: "16:00", grace: 15, days: [0, 1, 2, 3, 4] };
const attHM = (s, def) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(s || "")) ? String(s) : def;
const attMin = (hm) => +hm.slice(0, 2) * 60 + +hm.slice(3, 5);
const attNowMin = (t) => { const f = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Riyadh", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(t)); return attMin(f.replace(/[^\d:]/g, "").padStart(5, "0")); };
const attDow = (day) => new Date(day + "T12:00:00Z").getUTCDay();
function attSch(e) { const gr = parseInt(e && e.grace, 10), ds = Array.isArray(e && e.days) ? [...new Set(e.days.map(x => parseInt(x, 10)).filter(x => x >= 0 && x <= 6))].sort() : null;
  return { start: attHM(e && e.start, ATT_SCH.start), end: attHM(e && e.end, ATT_SCH.end), grace: isNaN(gr) ? ATT_SCH.grace : Math.max(0, Math.min(120, gr)), days: ds && ds.length ? ds : ATT_SCH.days.slice() }; }
const attLate = (ent, t) => { const sc = attSch(ent), m = attNowMin(t) - attMin(sc.start); return m > sc.grace ? m : 0; };
const attEarly = (ent, t) => { const m = attMin(attSch(ent).end) - attNowMin(t); return m > 0 ? m : 0; };
async function attEnts() { const e = await attStore().get("ents", { type: "json" }).catch(() => null); return (Array.isArray(e) && e.length ? e : ATT_DEF).map(x => Object.assign({}, x, { r: attR(x) }, attSch(x))); }
const attSlack = () => 0; /* النطاق صارم: لا سماحية إضافية فوق نطاق الجهة */
const ATT_MAX_ACC = 100; /* أقصى خطأ مقبول في تحديد الموقع (م) */
/* المناطق الإدارية: للتحقق عند غياب إحداثيات المشروع — يُقبل الموقع داخل منطقة المشروع (أو على بعد ≤ 5 كم من حدودها المبسّطة) */
const ATT_REG_EDGE = 5000;
const attNz = (s) => String(s || "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/^منطقه\s+/, "").replace(/\s+/g, " ").trim();
function attRegFind(rg) { const k = attNz(rg); if (!k || /المملكه|جميع|عام/.test(k)) return null; const hits = SA_REG.filter(f => k.includes(attNz(f.n))); return hits.length ? { n: hits[0].n, p: hits.flatMap(h => h.p) } : null; }
function attRegCheck(ll, reg) { const x = ll[1], y = ll[0]; let inside = false, best = Infinity; const kx = 111320 * Math.cos(y * Math.PI / 180), ky = 110540;
  for (const poly of reg.p) { for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
      const ax = (xi - x) * kx, ay = (yi - y) * ky, bx = (xj - x) * kx, by = (yj - y) * ky, dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0;
      best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy)); } }
  return { inside, edge: Math.round(best), ok: inside || best <= ATT_REG_EDGE }; }
/* استثناءات نطاق الحضور لمشاريع محددة (م): كودُ المشروع ← أقصى مسافة. القيم الافتراضية تُستبدل بما يُحفظ من الإعدادات */
const ATT_PR_DEF = { "AC-01": 50000, "FI-09": 50000, "FI-10": 50000 };
const attPrjR = async () => { const v = await attStore().get("prj_r", { type: "json" }).catch(() => null); return v && typeof v === "object" ? v : ATT_PR_DEF; };
const ATT_MATCH = 0.55; /* أقصى مسافة بين بصمتي الوجه (face-api) لاعتبارهما نفس الشخص */
const attDay = (t) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t || Date.now()));
const attName = (s) => clean(s, 80).replace(/\s+/g, " ").replace(/[ًٌٍَُِّْـ]/g, "");
const attKey = (g, n) => "p_" + g + "_" + crypto.createHash("sha1").update(n.replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").toLowerCase()).digest("hex").slice(0, 20);
const attDesc = (a) => Array.isArray(a) && a.length === 128 && a.every(x => typeof x === "number" && isFinite(x) && Math.abs(x) < 2) ? a.map(x => Math.round(x * 1e5) / 1e5) : null;
const attPhoto = (s) => { s = String(s || ""); return /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{200,160000}$/.test(s) ? s : ""; };
const attDist = (a, b) => { let t = 0; for (let i = 0; i < 128; i++) { const d = a[i] - b[i]; t += d * d; } return Math.sqrt(t); };
const attSim = (d) => Math.max(0, Math.min(100, Math.round((1 - d / (2 * ATT_MATCH)) * 100)));
function attMeters(a, b) { const R = 6371000, r = (x) => x * Math.PI / 180, dLa = r(b[0] - a[0]), dLo = r(b[1] - a[1]);
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dLo / 2) ** 2; return Math.round(2 * R * Math.asin(Math.sqrt(h))); }
const attLL = (x) => { const a = +(x && x[0]), b = +(x && x[1]); return (a > 10 && a < 35 && b > 30 && b < 60) ? [Math.round(a * 1e6) / 1e6, Math.round(b * 1e6) / 1e6] : null; };
async function attLink(S, tok) { if (!/^[A-Za-z0-9_-]{16,64}$/.test(tok)) return null; const r = await S.get(tok, { type: "json" });
  return (r && !r.revoked && r.exp >= Date.now() && r.scope && r.scope.v === "att") ? r : null; }
// الاجتماعات: متجر مستقل · m_<id> (المحضر + التفريغ + رابط الصوت) · idx (فهرس مختصر) · people (دليل الأسماء)
const mtStore = () => globalThis.__REEF_MT_STORE || getStore({ name: "reef-meet", consistency: "strong" });
const MT_DEPTS = ["PMO", "وحدة الأعمال الهندسية", "الأداء والمتابعة"];
const mtT = (x, n) => String(x == null ? "" : x).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f<>]/g, " ").slice(0, n);
const mtL = (x, n) => clean(x, n).replace(/\s+/g, " ");
const mtAudio = (u) => { u = String(u || "").trim(); return /^https:\/\/res\.cloudinary\.com\/[A-Za-z0-9_-]+\/(video|raw)\/upload\/[^\s"'<>]{1,400}$/.test(u) ? u : ""; };
const mtSplit = (s) => String(s || "").split(/\s*[،,؛;]\s*/).map(x => mtL(x, 80)).filter(x => x.length > 1);
function mtClean(r) { r = r && typeof r === "object" ? r : {}; const m = r.min && typeof r.min === "object" ? r.min : {}, A = (a, n) => (Array.isArray(a) ? a : []).slice(0, n);
  const min = { title: mtL(m.title, 200), place: mtL(m.place, 120), date: mtL(m.date, 20), time: mtL(m.time, 10), chair: mtL(m.chair, 120), next: mtL(m.next, 160),
    att: A(m.att, 120).map(x => mtL(x, 80)).filter(Boolean),
    prev: A(m.prev, 80).map(x => ({ task: mtT(x && x.task, 800), owner: mtL(x && x.owner, 400), status: mtL(x && x.status, 20) })).filter(x => x.task.trim()),
    disc: A(m.disc, 80).map(x => mtT(x, 2000)).filter(x => x.trim()),
    dec: A(m.dec, 80).map(x => ({ task: mtT(x && x.task, 800), owner: mtL(x && x.owner, 400), due: mtL(x && x.due, 60) })).filter(x => x.task.trim()) };
  const now = Date.now();
  return { id: String(r.id || ""), title: mtL(r.title, 200) || min.title || "اجتماع", created: Math.min(now, +r.created || now), upd: now,
    transcript: mtT(r.transcript, 400000), notes: mtT(r.notes, 8000), audioUrl: mtAudio(r.audioUrl), dur: Math.max(0, Math.min(86400, +r.dur || 0)) || null, min }; }
const mtSum = (x) => ({ id: x.id, title: x.title, created: x.created, upd: x.upd, date: x.min.date, audio: !!x.audioUrl, dur: x.dur, tr: x.transcript.length,
  att: x.min.att, dec: x.min.dec.map(d => ({ task: d.task.slice(0, 300), owner: d.owner })) });
const pfStore = () => globalThis.__REEF_PF_STORE || getStore({ name: "reef-portfolio", consistency: "strong" });
const authStore = () => globalThis.__REEF_AUTH_STORE || getStore({ name: "reef-auth", consistency: "strong" });
const geoStore = () => globalThis.__REEF_GEO_STORE || getStore({ name: "reef-geo", consistency: "strong" });
// روابط مواقع Google Maps (المختصرة والكاملة) → إحداثيات · الطلب مقصور على نطاقات Google فقط
const GEO_HOST = /^(maps\.app\.goo\.gl|goo\.gl|g\.co|(www\.|maps\.)?google\.(com|com\.sa|[a-z]{2,3}(\.[a-z]{2})?))$/i;
function geoLL(s) { s = String(s || "").replace(/&amp;/g, "&"); try { s = decodeURIComponent(s); } catch (e) {}
  const P = [/!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/, /[?&](?:q|query|ll|daddr|destination)=(-?\d{1,2}\.\d+)\s*,\s*\+?(-?\d{1,3}\.\d+)/,
    /\/(?:search|place|dir)\/(-?\d{1,2}\.\d+)\s*,\s*\+?(-?\d{1,3}\.\d+)/, /@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/];
  for (const re of P) { const m = s.match(re); if (m) { const a = +m[1], b = +m[2]; if (a > 10 && a < 35 && b > 30 && b < 60) return [Math.round(a * 1e6) / 1e6, Math.round(b * 1e6) / 1e6]; } } return null; }
async function geoResolve(u) { let cur = u;
  for (let i = 0; i < 6; i++) { let x; try { x = new URL(cur); } catch (e) { return null; } if (!/^https?:$/.test(x.protocol) || !GEO_HOST.test(x.hostname)) return null;
    const ll = geoLL(cur); if (ll) return ll;
    const r = await fetch(x.href, { redirect: "manual", headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "accept-language": "ar,en" }, signal: AbortSignal.timeout(5000) });
    const loc = r.headers.get("location"); if (loc && r.status >= 300 && r.status < 400) { cur = new URL(loc, x.href).href; continue; }
    return null; } /* لا نقرأ محتوى الصفحة: الإحداثيات فيها قد تكون لمركز العرض لا لموقع المكان */
  return null; }
const DAY = 864e5;
const clean = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, n || 120);
function expiryFrom(d, base) {
  if (d.until) { const t = Date.parse(d.until); if (!isNaN(t)) return t + (/T/.test(String(d.until)) ? 0 : DAY - 1); }
  const days = Math.max(1 / 24, Math.min(366, +d.days || 7));
  return (base || Date.now()) + days * DAY;
}
function safeEq(a, b) { a = Buffer.from(String(a || "")); b = Buffer.from(String(b || "")); return a.length === b.length && crypto.timingSafeEqual(a, b); }
// نطاق الرابط: لوحة الأداء العامة (بفلاترها) أو لوحة مشروع واحد — بدونه يفتح المنصة كاملة للعرض فقط
// رابط الاستشاري: المنصة كاملة للعرض فقط لكن بمشاريع هذا الاستشاري فقط (تُفلتر البيانات على الخادم)
const cNorm = (s) => String(s || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, " ").trim();
const isCons = (r) => !!(r && r.scope && r.scope.v === "cons" && r.scope.c);
function consPf(pf, c) { c = cNorm(c); const data = (pf.data || []).filter(p => p && cNorm(p.consultant) === c), codes = new Set(data.map(p => String(p.code || "").trim()));
  const o = Object.assign({}, pf, { data, cancelled: [] });
  if (pf.pay && Array.isArray(pf.pay.rows)) o.pay = Object.assign({}, pf.pay, { rows: pf.pay.rows.filter(r => r && codes.has(String(r.c || "").trim())) });
  if (pf.stg) o.stg = Object.assign({}, pf.stg, { rows: [] });
  return o; }
const attCons = (t) => cNorm(t).replace(/(^|\s)(شركه|مكتب|مؤسسه|استشاري|الاستشاري|للاستشارات|الاستشارات|الهندسيه|هندسيه|وشركاه|وشركاوه)(?=\s|$)/g, " ").replace(/\s+/g, " ").trim();
async function consCodes(r) { const pf = await pfStore().get("pf", { type: "json" }).catch(() => null); return new Set(consPf(pf || {}, r.scope.c).data.map(p => String(p.code || "").trim())); }
function cleanScope(s) { if (!s || typeof s !== "object") return null; const v = clean(s.v, 8); if (v !== "dash" && v !== "pd" && v !== "live" && v !== "visit" && v !== "att" && v !== "cons") return null;
  if (v === "cons") { const c = clean(s.c, 80); return c ? { v, c } : null; }
  if (v === "att") { const g = parseInt(s.g, 10); if (!(g >= 1 && g <= 99)) return null; const ll = attLL(s.ll); return { v, g, ll, r: ll ? Math.max(30, Math.min(5000, parseInt(s.r, 10) || 200)) : 0, place: clean(s.place, 120), by: clean(s.by, 80) }; }
  if (v === "visit") { const o = { v }; const c = clean(s.code, 30); if (c) { o.code = c; o.name = clean(s.name, 160); } return o; }
  const o = { v }; if (v === "pd") { o.code = clean(s.code, 30); if (!o.code) return null; o.name = clean(s.name, 160); }
  if (v === "dash" && s.f && typeof s.f === "object") { o.f = {}; ["region", "sector", "ptype", "cat"].forEach(k => { const x = s.f[k]; if (Array.isArray(x)) o.f[k] = x.slice(0, 20).map(y => clean(y, 60)).filter(Boolean); else if (x) o.f[k] = clean(x, 60); }); }
  return o; }
async function viewA(tok, r) { const A = actStore(); const [ss, v, o] = await Promise.all([A.get("s_" + tok, { type: "json" }).catch(() => null), A.get("v_" + tok, { type: "json" }).catch(() => null), A.get("o_" + tok, { type: "json" }).catch(() => null)]); return view(r, { s: ss, v, o }); }
function view(r, a) { const now = Date.now(); a = a || {}; const ss = a.s || r.sess, pv = a.v || { pages: r.pages, trail: r.trail };
  return { token: r.token, label: r.label, created: r.created, exp: r.exp, revoked: !!r.revoked, views: r.views || 0, lastView: r.lastView || null, scope: r.scope || null,
  devices: r.devs ? Object.keys(r.devs).length : null, devList: r.devs ? Object.values(r.devs).sort((a, b) => b.last - a.last).slice(0, 12).map(x => ({ ua: x.ua, last: x.last, n: x.n })) : [],
  lastSess: ss ? { start: ss.start, last: Math.max(ss.last || 0, (a.v && a.v.at && a.v.sid === ss.sid) ? a.v.at : 0), ua: ss.ua || "" } : null,
  pages: pv.pages ? Object.keys(pv.pages).map(k => ({ p: k, n: pv.pages[k].n, last: pv.pages[k].last })).sort((x, y) => y.last - x.last).slice(0, 40) : [],
  trail: (pv.trail || []).slice(-120).reverse(),
  opens: ((a.o && a.o.list) || []).slice(-100).reverse().map(x => ({ sid: x.sid, ua: x.ua, start: x.start, last: x.last })),
  status: r.revoked ? "revoked" : (r.exp < now ? "expired" : "active") }; }

export default async (req) => {
  if (req.method !== "POST") return J(405, { error: "POST only" });
  let d; try { d = await req.json(); } catch (e) { return J(400, { error: "طلب غير صالح" }); }
  const S = store();
  const tok = clean(d.token, 64);
  const ADM = AUTH.isAdmin(d.key, req.headers);
  let _lk; const LINK = async () => { if (_lk !== undefined) return _lk; _lk = null; const vc = AUTH.viewer(req.headers); if (vc && vc.p === "tk") return (_lk = { scope: { v: "tk" } }); const lt = /^[A-Za-z0-9_-]{16,64}$/.test(tok) ? tok : (vc && vc.t) || ""; if (lt) { const tok = lt; const r = await S.get(tok, { type: "json" }).catch(() => null); if (r && !r.revoked && r.exp >= Date.now() && !(r.scope && r.scope.v === "att")) _lk = r; } return _lk; };
  const CK = (n, v, age) => n + "=" + v + "; Path=/; Max-Age=" + age + "; HttpOnly; Secure; SameSite=Lax";
  try {
    // ===== الدخول للمنصة الرئيسية (اسم مستخدم + كلمة مرور) =====
    if (d.action === "login") {
      const ip = crypto.createHash("sha256").update("ip:" + (req.headers.get("x-nf-client-connection-ip") || req.headers.get("x-forwarded-for") || "?")).digest("hex").slice(0, 24);
      const L = authStore(), fk = "f_" + ip, f = (await L.get(fk, { type: "json" }).catch(() => null)) || { n: 0, t: 0 }, win = Date.now() - f.t < 15 * 60e3;
      if (win && f.n >= 8) return J(429, { ok: false, error: "محاولات كثيرة خاطئة — حاول مرة أخرى بعد ربع ساعة" });
      const U = String(process.env.REEF_USER || "admin").trim(), P = String(process.env.REEF_PASS || process.env.SHARE_ADMIN_KEY || "");
      const ok = !!(P && AUTH.safeEq(String(d.u || "").trim().toLowerCase(), U.toLowerCase()) && AUTH.safeEq(String(d.p || ""), P));
      if (!ok) { await L.setJSON(fk, { n: (win ? f.n : 0) + 1, t: Date.now() }).catch(() => {}); await new Promise(r => setTimeout(r, 600)); return J(200, { ok: false, error: "اسم المستخدم أو كلمة المرور غير صحيحة" }); }
      await L.delete(fk).catch(() => {}); const days = d.remember === false ? 1 : 30, key = AUTH.sign("a", days * 864e5, { u: U });
      return new Response(JSON.stringify({ ok: true, key, days }), { status: 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "set-cookie": CK("reef_s", key, days * 86400) } });
    }
    if (d.action === "logout") { const h = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }); h.set("clear-site-data", "\"cache\""); /* يمسح نسخة الصفحة المحفوظة عند الخروج */ h.append("set-cookie", CK("reef_s", "", 0)); h.append("set-cookie", CK("reef_v", "", 0)); return new Response(JSON.stringify({ ok: true }), { status: 200, headers: h }); }
    if (d.action === "sess") return J(200, { ok: true, admin: ADM });
    // ===== بوابة الصفحة (تستدعيها دالة الحافة): هل رمز الرابط صالح؟ =====
    if (d.action === "gate") {
      const pk = String(d.p || ""); if (!/^[A-Za-z0-9_-]{16,64}$/.test(tok)) return J(200, { ok: false });
      if (pk === "tk") { const st = (await tkStore().get("staff", { type: "json" }).catch(() => null)) || []; return J(200, { ok: !!st.find(x => x.t && AUTH.safeEq(x.t, tok) && x.on !== false), full: false }); }
      const r = await S.get(tok, { type: "json" }).catch(() => null); if (!r || r.revoked || r.exp < Date.now()) return J(200, { ok: false });
      if ((pk === "att") !== !!(r.scope && r.scope.v === "att")) return J(200, { ok: false });
      return J(200, { ok: true, full: !r.scope, v: (r.scope && r.scope.v) || "" });
    }
    // ===== تحقق الزائر (بدون مفتاح) =====
    if (d.action === "check") {
      if (!/^[A-Za-z0-9_-]{16,64}$/.test(tok)) return J(200, { ok: false, why: "notfound" });
      const r = await S.get(tok, { type: "json" });
      if (!r) return J(200, { ok: false, why: "notfound" });
      if (r.revoked) return J(200, { ok: false, why: "revoked" });
      if (r.exp < Date.now()) return J(200, { ok: false, why: "expired", exp: r.exp });
      if (!!(r.scope && r.scope.v === "att") !== (d.kind === "att")) return J(200, { ok: false, why: "notfound" });
      if (d.count) { const now = Date.now(); r.views = (r.views || 0) + 1; r.lastView = now;
        const dev = clean(d.dev, 40), ua = clean(d.ua, 60), sid = clean(d.sid, 40);
        if (/^[A-Za-z0-9_-]{8,40}$/.test(dev)) { r.devs = r.devs || {}; const o = r.devs[dev] || { first: now, n: 0 }; o.ua = ua || o.ua || ""; o.last = now; o.n = (o.n || 0) + 1; r.devs[dev] = o;
          const ks = Object.keys(r.devs); if (ks.length > 60) { ks.sort((a, b) => r.devs[a].last - r.devs[b].last).slice(0, ks.length - 60).forEach(k => delete r.devs[k]); } }
        await S.setJSON(tok, r);
        if (/^[A-Za-z0-9_-]{8,40}$/.test(sid)) await actStore().setJSON("s_" + tok, { sid, start: now, last: now, ua: ua || "", dev });
        // سجل كل فتح للرابط = زيارة مستقلة (البداية + آخر نبض)
        try { const A = actStore(), o = (await A.get("o_" + tok, { type: "json" })) || { list: [] };
          o.list.push({ sid: /^[A-Za-z0-9_-]{8,40}$/.test(sid) ? sid : "", dev: /^[A-Za-z0-9_-]{8,40}$/.test(dev) ? dev : "", ua: ua || "", start: now, last: now });
          o.list = o.list.slice(-200); await A.setJSON("o_" + tok, o); } catch (e) {} }
      return J(200, { ok: true, exp: r.exp, label: r.label, scope: r.scope || null });
    }
    // ===== نبض الجلسة: يحدّث مدة آخر فتح للرابط =====
    if (d.action === "beat") {
      if (!/^[A-Za-z0-9_-]{16,64}$/.test(tok)) return J(200, { ok: false });
      const r = await S.get(tok, { type: "json" }); if (!r || r.revoked || r.exp < Date.now()) return J(200, { ok: false });
      const sid = clean(d.sid, 40), now = Date.now(), A = actStore(), ss = await A.get("s_" + tok, { type: "json" });
      if (ss && ss.sid === sid) { ss.last = now; await A.setJSON("s_" + tok, ss); }
      if (/^[A-Za-z0-9_-]{8,40}$/.test(sid)) { try { const o = await A.get("o_" + tok, { type: "json" }); const e = o && o.list && [...o.list].reverse().find(x => x.sid === sid); if (e && now - e.last < 6 * 36e5) { e.last = now; await A.setJSON("o_" + tok, o); } } catch (e) {} }
      return J(200, { ok: true });
    }
    // ===== الشاشات التي فتحها الزائر: عدد مرات فتح كل شاشة + آخر الزيارات =====
    if (d.action === "visit") {
      if (!/^[A-Za-z0-9_-]{16,64}$/.test(tok)) return J(200, { ok: false });
      const r = await S.get(tok, { type: "json" }); if (!r || r.revoked || r.exp < Date.now()) return J(200, { ok: false });
      const p = clean(d.page, 90), ua = clean(d.ua, 60), sid = clean(d.sid, 40), now = Date.now(); if (!p) return J(200, { ok: false });
      const A = actStore(), v = (await A.get("v_" + tok, { type: "json" })) || { pages: r.pages || {}, trail: r.trail || [] };
      v.pages = v.pages || {}; const o = v.pages[p] || { n: 0 }; o.n++; o.last = now; v.pages[p] = o;
      const ks = Object.keys(v.pages); if (ks.length > 80) ks.sort((a, b) => v.pages[a].last - v.pages[b].last).slice(0, ks.length - 80).forEach(k => delete v.pages[k]);
      v.trail = (v.trail || []).concat([{ p, at: now, ua, sid: /^[A-Za-z0-9_-]{8,40}$/.test(sid) ? sid : undefined }]).slice(-120); v.at = now; v.sid = sid;
      await A.setJSON("v_" + tok, v);
      return J(200, { ok: true });
    }
    // ===== المهام اليومية للموظفين: رابط شخصي لكل موظف (?tk=) · عرض أسبوعي للمسؤول وروابط العرض =====
    if (/^tk_/.test(d.action || "")) {
      const F = tkStore(), admin = ADM;
      let staff = (await F.get("staff", { type: "json" })) || null;
      const pub = (x) => ({ id: x.id, n: x.n, r: x.r || "", on: x.on !== false });
      const saveStaff = () => F.setJSON("staff", staff);
      if (d.action === "tk_me" || d.action === "tk_put") {
        const me = (staff || []).find(x => x.t && safeEq(x.t, tok) && x.on !== false); if (!me) return J(200, { ok: false, why: "invalid", error: "الرابط غير صالح أو تم إيقافه" });
        if (d.action === "tk_me") { const from = tkDOk(d.from) ? d.from : tkDay(Date.now() - 6 * 864e5); return J(200, { ok: true, me: pub(me), today: tkDay(), entries: await tkRange(F, from, Math.max(1, Math.min(62, +d.days || 7)), me.id) }); }
        const day = String(d.day || ""); if (!tkDOk(day)) return J(400, { error: "تاريخ غير صالح" });
        const age = (Date.parse(tkDay()) - Date.parse(day)) / 864e5; if (age > 14 || age < -1) return J(403, { error: "يمكن تسجيل مهام آخر أسبوعين فقط" });
        const k = "d_" + me.id + "_" + day.replace(/-/g, ""), prev = await F.get(k, { type: "json" }).catch(() => null);
        const e = { sid: me.id, n: me.n, day, items: tkItems(d.items), note: clean(d.note, 1000), at: prev ? prev.at : Date.now(), upd: Date.now() };
        if (!e.items.length && !e.note) { if (prev) await F.delete(k); return J(200, { ok: true, entry: null }); }
        await F.setJSON(k, e); return J(200, { ok: true, entry: e }); }
      if (/^tk_c(me|set|cfg)$/.test(d.action)) {
        const me = (staff || []).find(x => x.t && safeEq(x.t, tok) && x.on !== false); if (!me) return J(200, { ok: false, why: "invalid", error: "الرابط غير صالح أو تم إيقافه" });
        const cfg = await tkcCfg(F, me.id), today = tkDay(), all = ((await F.get("prj", { type: "json" }).catch(() => null)) || {}).list || [];
        /* الموظف يرى أسماء المشاريع للاختيار، وبيانات البطاقة لمشاريعه فقط */
        const view = () => { const mine = new Set(cfg.prj.map(x => x.c)); return { cfg, cards: all.filter(x => mine.has(x.c)) }; };
        if (d.action === "tk_cme") { const M = {}; for (const m of tkcMonths(d.months)) M[m] = (await F.get("m_" + me.id + "_" + m, { type: "json" }).catch(() => null)) || {};
          return J(200, { ok: true, today, ...view(), list: all.map(x => ({ c: x.c, n: x.n, rg: x.rg, st: x.st, run: x.run })), marks: M }); }
        if (d.action === "tk_ccfg") {
          if (Array.isArray(d.prj)) { const ok = new Set(all.map(x => x.c)), was = new Map(cfg.prj.map(x => [x.c, x])); const C = [...new Set(d.prj.map(String))].filter(c => ok.has(c) || was.has(c)); if (C.length > 40) return J(400, { error: "الحد الأقصى 40 مشروعاً" }); cfg.prj = C.map(c => was.get(c) || { c, ad: today }); }
          if (d.add) { const x = clean(d.add.t, 200).replace(/\s+/g, " "), fq = String(d.add.f || ""), p = String(d.add.p || ""); if (x.length < 3) return J(400, { error: "اكتب نص النقطة" }); if (!["d", "w", "m"].includes(fq)) return J(400, { error: "اختر التكرار" });
            if (p && !cfg.prj.some(y => y.c === p)) return J(400, { error: "المشروع غير موجود في قائمتك" }); if (cfg.pts.filter(y => !y.del).length >= 40) return J(400, { error: "الحد الأقصى 40 نقطة" });
            cfg.pts.push({ id: "x" + crypto.randomBytes(4).toString("hex"), t: x, f: fq, p, ad: today }); }
          if (d.del) { const x = cfg.pts.find(y => y.id === d.del); if (x) x.del = today; }
          await F.setJSON("c_" + me.id, { prj: cfg.prj, pts: cfg.pts }); return J(200, { ok: true, ...view() }); }
        /* تسجيل علامة أو أكثر: دمج مع المحفوظ حتى لا تضيع علامات جهاز آخر */
        const by = {}; for (const o of (Array.isArray(d.ops) ? d.ops : []).slice(0, 300)) { const [c, pt, per] = String(o && o.k || "").split("|"), cu = cfg.pts.find(x => x.id === pt && !x.del), fq = (Object.hasOwn(TKC_F, pt) && TKC_F[pt]) || (cu && cu.f);
          if (!fq || !cfg.prj.some(x => x.c === c) || (cu && cu.p && cu.p !== c)) return J(400, { error: "نقطة غير معروفة" }); if (!tkcPer(fq, String(per || ""), today)) return J(403, { error: "لا يمكن التسجيل في هذه الفترة (آخر أسبوعين فقط)" });
          (by[per.slice(0, 7).replace("-", "")] = by[per.slice(0, 7).replace("-", "")] || []).push([[c, pt, per].join("|"), o]); }
        const M = {}; let nac = false; for (const m of Object.keys(by)) { const k = "m_" + me.id + "_" + m, v = (await F.get(k, { type: "json" }).catch(() => null)) || {};
          for (const [id, o] of by[m]) { const nt = clean(o.n, 300), s = o.s === 1 ? 1 : o.s === 0 ? 0 : null, [c, pt, per] = id.split("|"), ph = Array.isArray(o.p) ? o.p.map(_url).filter(Boolean).slice(0, 10) : (v[id] && v[id].p) || [];
            if (pt !== "ph" && tkcNaPut(cfg.na, c + "|" + pt, per, o.s === 2 ? 2 : s)) nac = true;
            if (s == null && !nt && !ph.length) delete v[id]; else v[id] = { s, ...(nt ? { n: nt } : {}), ...(ph.length ? { p: ph } : {}), at: Date.now() }; }
          await F.setJSON(k, v); M[m] = v; }
        if (nac) await F.setJSON("a_" + me.id, cfg.na);
        return J(200, { ok: true, marks: M, na: cfg.na }); }
      let viewer = admin;
      if (!viewer && /^[A-Za-z0-9_-]{16,64}$/.test(tok)) { const r = await S.get(tok, { type: "json" }); if (r && !r.revoked && r.exp >= Date.now() && (!r.scope || r.scope.v === "dash" || r.scope.v === "live")) viewer = true; }
      if (!viewer) return J(403, { ok: false, error: "غير مصرح" });
      if (d.action === "tk_week") { const from = tkDOk(d.from) ? d.from : tkDay(Date.now() - 6 * 864e5);
        return J(200, { ok: true, today: tkDay(), staff: (staff || []).map(pub), entries: await tkRange(F, from, Math.max(1, Math.min(31, +d.days || 7))) }); }
      if (d.action === "tk_call") { const ms = tkcMonths(d.months), all = ((await F.get("prj", { type: "json" }).catch(() => null)) || {}).list || [], used = new Set();
        const S = await Promise.all((staff || []).map(async x => { const cfg = await tkcCfg(F, x.id), M = {}; if (cfg.prj.length) await Promise.all(ms.map(async m => { M[m] = (await F.get("m_" + x.id + "_" + m, { type: "json" }).catch(() => null)) || {}; })); cfg.prj.forEach(y => used.add(y.c)); return { ...pub(x), cfg, marks: M }; }));
        return J(200, { ok: true, today: tkDay(), staff: S, cards: all.filter(x => used.has(x.c)) }); }
      if (!admin) return J(403, { ok: false, error: "هذا الإجراء للمسؤول فقط" });
      /* بطاقات المشاريع لقائمة المتابعة: تصل من المنصة عند فتح المهام ومع كل رفع للمحفظة (بدون مبالغ مالية) */
      if (d.action === "tk_prj_put") { const at = isNaN(Date.parse(d.at)) ? 0 : Date.parse(d.at), was = (await F.get("prj", { type: "json" }).catch(() => null)) || {}; if (was.at && at < was.at) return J(200, { ok: true, kept: true });
        const N = (x) => { x = Math.round(+x); return x >= 0 && x <= 999 ? x : null; };
        const list = (Array.isArray(d.list) ? d.list : []).slice(0, 1000).map(x => ({ c: clean(x && x.c, 40).replace(/\|/g, ""), n: clean(x && x.n, 200), rg: clean(x && x.rg, 60), ct: clean(x && x.ct, 120), st: clean(x && x.st, 40), cc: /^#[0-9A-Fa-f]{6}$/.test(String(x && x.cc)) ? x.cc : "", run: x && x.run ? 1 : 0, end: tkDOk(x && x.end) ? x.end : "", pl: x && x.pl != null ? N(x.pl) : null, ac: x && x.ac != null ? N(x.ac) : null, cl: N(x && x.cl) || 0, vo: x && x.vo ? 1 : 0, ni: x && x.ni ? 1 : 0 })).filter(x => x.c && x.n);
        if (!list.length) return J(400, { error: "لا توجد مشاريع" }); await F.setJSON("prj", { at, list }); return J(200, { ok: true, n: list.length }); }
      if (!admin) return J(403, { ok: false, error: "هذا الإجراء للمسؤول فقط" });
      if (d.action === "tk_staff") {
        if (!staff) { staff = (Array.isArray(d.seed) ? d.seed : []).slice(0, 200).map(n => clean(n, 80)).filter(n => n.length >= 3).map(n => ({ id: crypto.randomBytes(5).toString("hex"), n, r: "", t: crypto.randomBytes(18).toString("base64url"), on: true, at: Date.now() })); if (staff.length) await saveStaff(); }
        return J(200, { ok: true, staff: staff || [] }); }
      staff = staff || [];
      if (d.action === "tk_staff_put") { const n = clean(d.n, 80).replace(/\s+/g, " "), r = clean(d.r, 80); if (n.length < 3) return J(400, { error: "اكتب الاسم كاملاً" });
        let x = d.id ? staff.find(y => y.id === d.id) : null;
        if (x) { x.n = n; x.r = r; if (d.on != null) x.on = !!d.on; }
        else { if (staff.some(y => y.n === n)) return J(400, { error: "الاسم موجود بالفعل" }); if (staff.length >= 300) return J(400, { error: "عدد كبير" }); x = { id: crypto.randomBytes(5).toString("hex"), n, r, t: crypto.randomBytes(18).toString("base64url"), on: true, at: Date.now() }; staff.push(x); }
        await saveStaff(); return J(200, { ok: true, staff }); }
      if (d.action === "tk_staff_del") { staff = staff.filter(y => y.id !== d.id); await saveStaff(); return J(200, { ok: true, staff }); }
      if (d.action === "tk_staff_regen") { const x = staff.find(y => y.id === d.id); if (!x) return J(404, { error: "غير موجود" }); x.t = crypto.randomBytes(18).toString("base64url"); await saveStaff(); return J(200, { ok: true, staff }); }
      return J(400, { error: "إجراء غير معروف" });
    }
    // ===== المركز الإعلامي: أخبار يضيفها المسؤول · القراءة للمسؤول أو أي رابط عرض صالح =====
    if (/^mc_/.test(d.action || "")) {
      const admin = ADM;
      let ok = admin;
      if (!ok && /^[A-Za-z0-9_-]{16,64}$/.test(tok)) { const r = await S.get(tok, { type: "json" }); if (r && !r.revoked && r.exp >= Date.now() && !(r.scope && (r.scope.v === "att" || r.scope.v === "visit"))) ok = true; }
      if (!ok) return J(403, { ok: false, error: "غير مصرح" });
      const M = mcStore(); let items = (await M.get("items", { type: "json" }).catch(() => null)) || [];
      if (d.action === "mc_live_get") return J(200, { ok: true, live: (await M.get("live", { type: "json" }).catch(() => null)) || {} });
      if (d.action === "mc_get") return J(200, { ok: true, items, secs: (await M.get("secs", { type: "json" }).catch(() => null)) || {} });
      if (!admin) return J(403, { ok: false, error: "هذا الإجراء للمسؤول فقط" });
      if (d.action === "mc_put") { const x = d.item && typeof d.item === "object" ? d.item : {}; const T = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f<>]/g, " ").trim().slice(0, n);
        const k = ["news", "ach", "kb", "vid"].includes(x.k) ? x.k : "news"; const t = clean(x.t, 200).replace(/\s+/g, " "); if (t.length < 3) return J(400, { error: "اكتب عنوان الخبر" });
        const vu = String(x.v || "").trim(); const v = /^https:\/\/(www\.youtube\.com|youtu\.be|res\.cloudinary\.com|player\.vimeo\.com|vimeo\.com)\/[^\s"'<>]{1,300}$/.test(vu) ? vu : "";
        const o = { k, t, d: T(x.d, 6000), img: _url(x.img), imgs: (Array.isArray(x.imgs) ? x.imgs : []).slice(0, 12).map(_url).filter(Boolean), v, date: /^\d{4}-\d{2}-\d{2}$/.test(String(x.date || "")) ? x.date : new Date().toISOString().slice(0, 10), code: clean(x.code, 30), pin: !!x.pin, hide: !!x.hide };
        const i = x.id ? items.findIndex(y => y.id === x.id) : -1;
        if (i >= 0) items[i] = Object.assign({}, items[i], o, { upd: Date.now() }); else { if (items.length >= 400) return J(400, { error: "عدد كبير من الأخبار" }); items.unshift(Object.assign({ id: crypto.randomBytes(6).toString("hex"), at: Date.now() }, o)); }
        if (JSON.stringify(items).length > 2000000) return J(413, { error: "الحجم كبير" });
        await M.setJSON("items", items); return J(200, { ok: true, items }); }
      if (d.action === "mc_sec") { const secs = (await M.get("secs", { type: "json" }).catch(() => null)) || {}; const n = clean(d.sector, 80); if (!n) return J(400, { error: "القطاع مطلوب" }); const u = _url(d.img);
        if (u) secs[n] = u; else delete secs[n]; if (Object.keys(secs).length > 60) return J(400, { error: "عدد كبير" }); await M.setJSON("secs", secs); return J(200, { ok: true, secs }); }
      if (d.action === "mc_live") { const live = (await M.get("live", { type: "json" }).catch(() => null)) || {}; const c = clean(d.code, 30); if (!c) return J(400, { error: "الكود مطلوب" }); const u = _url(d.img);
        if (u) live[c] = u; else delete live[c]; if (Object.keys(live).length > 600) return J(400, { error: "عدد كبير" }); await M.setJSON("live", live); return J(200, { ok: true, live }); }
      if (d.action === "mc_del") { items = items.filter(y => y.id !== d.id); await M.setJSON("items", items); return J(200, { ok: true, items }); }
      return J(400, { error: "إجراء غير معروف" });
    }
    // ===== الزيارات الميدانية: حفظ (المسؤول بالمفتاح أو رابط زيارة صالح) · قائمة (المسؤول أو أي رابط صالح) =====
    if (d.action === "fv_put" || d.action === "fv_list" || d.action === "fv_names" || d.action === "fv_name_add") {
      let who = null, link = null;
      if (ADM) who = "admin";
      else if (/^[A-Za-z0-9_-]{16,64}$/.test(tok)) { const r = await S.get(tok, { type: "json" }); if (r && !r.revoked && r.exp >= Date.now() && !(r.scope && r.scope.v === "att")) { link = r; who = (r.scope && r.scope.v === "visit") ? "visit" : "view"; } }
      if (!who) return J(403, { ok: false, error: "الرابط غير صالح أو منتهي" });
      const F = fvStore();
      if (d.action === "fv_names") { const n = (await F.get("names", { type: "json" })) || []; return J(200, { ok: true, names: n }); }
      if (d.action === "fv_name_add") { if (who === "view") return J(403, { ok: false, error: "غير مصرح" }); const nm = clean(d.name, 80).replace(/\s+/g, " "); if (nm.length < 3) return J(400, { error: "اكتب الاسم كاملاً" });
        const n = (await F.get("names", { type: "json" })) || []; if (!n.some(x => x === nm)) { n.push(nm); if (n.length > 300) n.shift(); await F.setJSON("names", n); } return J(200, { ok: true, names: n }); }
      if (d.action === "fv_list") {
        const { blobs } = await F.list({ prefix: "fv_" }); let all = (await Promise.all((blobs || []).map(b => F.get(b.key, { type: "json" }).catch(() => null)))).filter(Boolean).sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 300);
        /* رابط الزيارة: ما أُرسل من نفس الرابط فقط، بملخص بسيط (يستخدمه أكثر من شخص فيرى كلٌّ ما أُرسل) */
        if (who === "visit") { const pre = tok.slice(0, 8), dh = dkHash(d.dk); return J(200, { ok: true, visits: all.filter(v => v.link === pre && !v.plan).slice(0, 60).map(v => { const mine = !!(dh && v.dkh && safeEq(dh, v.dkh)); const o = { id: v.id, no: v.no || "", code: v.code, name: v.name, date: v.date, by: v.by, rating: v.rating || "", n: (v.photos || []).length, ph: (v.cover || ((v.photos || [])[0] || {}).u || ""), mine }; if (mine) { const f = Object.assign({}, v); delete f.dkh; o.full = f; } return o; }) }); }
        all = all.map(v => { if (!v.dkh) return v; const f = Object.assign({}, v); delete f.dkh; return f; });
        if (isCons(link)) { const cs = await consCodes(link); all = all.filter(v => cs.has(String(v.code || "").trim())); }
        return J(200, { ok: true, visits: all }); }
      if (who === "view") return J(403, { ok: false, error: "هذا الرابط للعرض فقط" });
      let id = clean(d.id, 40), prev = null;
      if (id) { if (!/^[A-Za-z0-9]{8,40}$/.test(id)) return J(400, { ok: false, error: "معرّف غير صالح" }); prev = await F.get("fv_" + id, { type: "json" }); if (!prev) return J(404, { error: "الزيارة غير موجودة" });
        if (who !== "admin") { const dh = dkHash(d.dk); if (!(who === "visit" && prev.link === tok.slice(0, 8) && dh && prev.dkh && safeEq(dh, prev.dkh))) return J(403, { ok: false, error: "تعديل الزيارة متاح فقط من نفس الجهاز الذي أرسلها" }); } }
      else id = crypto.randomBytes(9).toString("hex");
      const v = cleanVisit(d.visit, prev); if (!v) return J(400, { error: "اختر المشروع" });
      if (who === "visit" && link.scope && link.scope.code && v.code !== link.scope.code) return J(403, { error: "هذا الرابط مخصص لمشروع آخر" });
      if (JSON.stringify(v).length > 200000) return J(413, { error: "حجم الزيارة كبير" });
      if (prev && prev.no) v.no = prev.no;
      else if (v.plan) { /* زيارة مخططة: بلا رقم تقرير حتى يُكتب تقريرها */ }
      else { const y = String(new Date().getFullYear()), sq = (await F.get("seq", { type: "json" })) || {}; sq[y] = (+sq[y] || 0) + 1; await F.setJSON("seq", sq); v.no = "FV-" + y + "-" + String(sq[y]).padStart(3, "0"); }
      v.id = id; v.at = prev ? prev.at : Date.now(); v.upd = Date.now(); v.via = prev ? prev.via : (who === "admin" ? "المنصة" : clean(link.label, 80) || "رابط زيارة"); if (!prev && link) v.link = tok.slice(0, 8); if (prev && prev.link) v.link = prev.link;
      if (prev && prev.dkh) v.dkh = prev.dkh; else if (!prev && who === "visit") { const dh = dkHash(d.dk); if (dh) v.dkh = dh; }
      await F.setJSON("fv_" + id, v); return J(200, { ok: true, visit: v });
    }
    // ===== الحضور برابط (بدون مفتاح): بيانات الرابط · تسجيل الحضور مع مطابقة الوجه والموقع =====
    if (d.action === "att_info" || d.action === "att_in" || d.action === "att_out" || d.action === "att_cal") {
      const r = await attLink(S, tok); if (!r) return J(200, { ok: false, why: "invalid" });
      const sc = r.scope, A = attStore(), E = await attEnts(), ent = E.find(x => x.g === sc.g); if (!ent) return J(200, { ok: false, why: "invalid" });
      const bLL = ent.ll || sc.ll || null; /* موقع المبنى (للجهات المكتبية) */
      let prjs = ent.kind === "project" ? ((await A.get("prj", { type: "json" }).catch(() => null)) || []) : [];
      if (prjs.length) { const fx = (await geoStore().get("fix", { type: "json" }).catch(() => null)) || {}; /* تصحيحات الموقع اليدوية من الخريطة لها الأولوية */
        prjs = prjs.map(x => fx[x.c] && attLL(fx[x.c]) ? Object.assign({}, x, { ll: attLL(fx[x.c]), src: "fix" }) : x); }
      if (prjs.length) { const PR = await attPrjR(); prjs = prjs.map(x => Object.hasOwn(PR, x.c) && PR[x.c] > 0 ? Object.assign({}, x, { r: PR[x.c] }) : x); }
      /* تحقق موقع المشروع: بالإحداثيات إن وُجدت، وإلا بحدود المنطقة */
      const prjChk = (pj, at) => { if (pj.ll) { const dd = attMeters(at, pj.ll), R = pj.r || ent.r; return { ok: dd <= R, r: R, dist: dd, by: "ll", msg: "أنت خارج نطاق موقع مشروع «" + pj.n + "» (تبعد " + attKm(dd) + " والمسموح " + attKm(R) + ")" }; }
        const rg = attRegFind(pj.rg); if (!rg) return { ok: true, dist: null, by: "none" };
        const c = attRegCheck(at, rg); return { ok: c.ok, dist: null, by: "region", rg: rg.n, edge: c.inside ? 0 : c.edge, msg: "المشروع بدون إحداثيات، وموقعك خارج منطقة " + rg.n }; };
      /* زيارات اليوم لنفس المهندس: سجل لكل مشروع */
      const vis = (L) => L.slice().sort((a, b) => a.at - b.at).map(x => ({ at: x.at, out: x.out ? x.out.at : null, late: x.late || 0, early: x.early || 0, dist: x.dist == null ? null : x.dist, prj: x.prj || null }));
      if (d.action === "att_info") { const { blobs } = await A.list({ prefix: "p_" + sc.g + "_" });
        let today = null; const qn = attName(d.name || "");
        if (qn.length >= 3) { const qp = await A.get(attKey(sc.g, qn), { type: "json" }).catch(() => null);
          if (qp) { const { blobs: tb } = await A.list({ prefix: "r_" + attDay().replace(/-/g, "") + "_" });
            const recs = (await Promise.all((tb || []).map(b => A.get(b.key, { type: "json" }).catch(() => null)))).filter(x => x && x.pid === qp.id && x.g === sc.g);
            if (recs.length) { const L = vis(recs); today = Object.assign({ name: qp.name, list: L }, L[L.length - 1]); } } }
        const ps = (await Promise.all((blobs || []).map(b => A.get(b.key, { type: "json" }).catch(() => null)))).filter(Boolean);
        return J(200, { ok: true, label: r.label, exp: r.exp, g: sc.g, team: ent.name, kind: ent.kind, r: ent.r, ll: bLL, place: ent.kind === "office" ? (ent.place || sc.place || "") : "", by: sc.by || "",
          names: ps.map(p => p.name).sort((a, b) => a.localeCompare(b, "ar")), projects: prjs.map(x => ({ c: x.c, n: x.n, ll: x.ll || null, r: x.r || null, rg: (attRegFind(x.rg) || {}).n || "" })), day: attDay(), today, sch: attSch(ent) }); }
      /* تقويم الحضور في الرابط: سجلات جهة الرابط فقط لشهر واحد — بدون صور ولا إحداثيات ولا أسباب الأعذار */
      if (d.action === "att_cal") { const mon = String(d.mon || ""), cur = attDay().slice(0, 7); if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(mon) || mon > cur) return J(400, { ok: false, error: "شهر غير صالح" });
        const { blobs } = await A.list({ prefix: "r_" + mon.replace("-", "") });
        const L = (await Promise.all((blobs || []).map(b => A.get(b.key, { type: "json" }).catch(() => null)))).filter(x => x && x.g === sc.g)
          .map(x => ({ d: x.day, n: x.name, at: x.at, out: x.out ? x.out.at : null, late: x.late || 0, dist: x.dist == null ? null : x.dist, c: x.prj ? x.prj.c : "", pn: x.prj ? x.prj.n : "" })).sort((a, b) => a.at - b.at);
        return J(200, { ok: true, mon, list: L }); }
      const desc = attDesc(d.desc); if (!desc) return J(400, { ok: false, error: "لم يتم التعرف على الوجه — أعد التصوير" });
      const photo = attPhoto(d.photo); if (!photo) return J(400, { ok: false, error: "الصورة غير صالحة — أعد التصوير" });
      const ll = attLL(d.ll), acc = Math.max(0, Math.min(100000, Math.round(+d.acc || 0))), sl = attSlack(acc);
      if (!ll) return J(400, { ok: false, error: "تعذّر تحديد موقعك — فعّل خدمة الموقع ثم أعد المحاولة" });
      if (acc > ATT_MAX_ACC) return J(200, { ok: false, why: "acc", acc, error: "دقة تحديد الموقع غير كافية (" + acc + " م) — فعّل GPS وأعد المحاولة" });
      const far = (dist, msg, R) => J(200, { ok: false, why: "far", dist, r: R || ent.r, error: msg });
      const OUT = d.action === "att_out", PRJ = ent.kind === "project", now = Date.now(), day = attDay(now);
      /* موظفو الجهة المسجّلون: للتعرّف بالوجه ومنع تسجيل نفس الوجه باسم ثانٍ */
      const team = async () => { const { blobs: pb } = await A.list({ prefix: "p_" + sc.g + "_" }); return (await Promise.all((pb || []).map(b => A.get(b.key, { type: "json" }).catch(() => null)))).filter(x => x && Array.isArray(x.desc)); };
      const rank = (L) => L.map(x => ({ p: x, d: attDist(desc, x.desc) })).sort((x, y) => x.d - y.d);
      let name = attName(d.name), p = null, first = false, sim = null, prj = null, dist = null, dh = null, chk = null;
      if (!name) { /* بدون اسم: التعرّف على الموظف من الصورة */
        const R = rank(await team()), b0 = R[0], b1 = R[1];
        if (!b0 || b0.d > ATT_MATCH) return J(200, { ok: false, why: "who", error: "لم نتعرّف عليك من الصورة — اكتب اسمك (إن كانت أول مرة يتم تسجيلك موظفاً جديداً)" });
        if (b1 && b1.d - b0.d < 0.05) return J(200, { ok: false, why: "who", error: "الصورة تشبه أكثر من موظف — اكتب اسمك" });
        p = b0.p; name = p.name; }
      else { if (name.length < 3 || !/[\u0600-\u06FFA-Za-z]{2}/.test(name)) return J(400, { ok: false, error: "اكتب اسمك كاملاً" }); p = await A.get(attKey(sc.g, name), { type: "json" }); }
      const pk = p ? "p_" + p.id : attKey(sc.g, name);
      if (OUT && !p) return J(200, { ok: false, why: "nop", error: "لا يوجد تسجيل سابق بهذا الاسم" });
      const { blobs: today } = await A.list({ prefix: "r_" + day.replace(/-/g, "") + "_" });
      const all = (await Promise.all((today || []).map(b => A.get(b.key, { type: "json" }).catch(() => null)))).filter(Boolean), mine = p ? all.filter(x => x.pid === p.id && x.g === sc.g).sort((a, b) => a.at - b.at) : [];
      /* المشروع: يُختار في كل تسجيل. المهندس يسجّل في أكثر من مشروع في اليوم نفسه (سجل لكل مشروع)، ونفس المشروع مرة واحدة في اليوم.
         الانصراف على المشروع المطلوب، وإلا آخر حضور لم يُسجَّل انصرافه */
      const oc = clean(d.prj, 40), orec = OUT ? (PRJ && oc && mine.find(x => x.prj && x.prj.c === oc)) || mine.filter(x => !x.out).pop() || mine[mine.length - 1] || null : null;
      if (PRJ) { const c = orec && orec.prj ? orec.prj.c : oc;
        prj = prjs.find(x => x.c === c) || (orec && orec.prj) || (!c && p && p.prj ? (prjs.find(x => x.c === p.prj.c) || p.prj) : null);
        if (!prj && !OUT) return J(200, { ok: false, why: "prj", error: "اختر المشروع" }); }
      const same = OUT ? null : PRJ ? mine.find(x => x.prj && x.prj.c === prj.c) || null : mine[0] || null;
      if (!p) { first = true;
        const dup = rank(await team())[0]; if (dup && dup.d <= ATT_MATCH * 0.85) return J(200, { ok: false, why: "dupface", error: "هذا الوجه مسجّل من قبل باسم «" + dup.p.name + "» — اختر اسمك من القائمة" });
        if (PRJ) { const ck = prjChk(prj, ll); dist = ck.dist; chk = ck; if (!ck.ok) return far(ck.dist, ck.msg, ck.r); }
        else if (bLL) { dist = attMeters(ll, bLL); if (dist - sl > ent.r) return far(dist, "أنت خارج نطاق مبنى " + ent.name); }
        p = { id: pk.slice(2), g: sc.g, name, ref: photo, desc, at: now, n: 0, dev: clean(d.dev, 40), home: ll, homeAcc: acc, prj: null, prjs: [] }; }
      else { const dd = attDist(desc, p.desc); sim = attSim(dd); if (dd > ATT_MATCH) return J(200, { ok: false, why: "face", sim, error: "الوجه لا يطابق الصورة المسجلة باسم «" + p.name + "»" });
        if (PRJ) { if (prj && !same) { const ck = prjChk(prj, ll); dist = ck.dist; chk = ck; if (!ck.ok) return far(ck.dist, ck.msg, ck.r); } }
        else { if (bLL) { dist = attMeters(ll, bLL); if (dist - sl > ent.r) return far(dist, "أنت خارج نطاق مبنى " + ent.name); }
          if (p.home) { dh = attMeters(ll, p.home); if (dh - sl - attSlack(p.homeAcc) > ent.r) return J(200, { ok: false, why: "home", dist: dh, r: ent.r, error: "موقعك مختلف عن موقع تسجيلك الأول" }); }
          else { p.home = ll; p.homeAcc = acc; } } }
      const pj = prj ? { c: prj.c, n: prj.n } : null;
      if (pj && !OUT && !same) { const was = p.prjs || (p.prj ? [p.prj] : []); p.prj = pj; p.prjs = [pj].concat(was.filter(x => x && x.c !== pj.c)).slice(0, 30); }
      if (OUT) { const rec = orec; if (!rec) return J(200, { ok: false, why: "noin", error: "لا يوجد تسجيل حضور اليوم" });
        if (now - rec.at < 60000) return J(200, { ok: false, why: "soon", error: "لا يمكن تسجيل الانصراف مباشرة بعد الحضور" });
        rec.out = { at: now, ll, acc, dist, dh, sim, photo, dev: clean(d.dev, 40), chk: chk ? chk.by : null }; rec.early = mine.some(x => x !== rec && !x.out) ? 0 : attEarly(ent, now); /* ما زال حاضراً في مشروع آخر */ rec.mins = Math.round((now - rec.at) / 60000);
        await A.setJSON("r_" + rec.id, rec); await A.setJSON(pk, p);
        return J(200, { ok: true, out: true, at: rec.at, outAt: now, mins: rec.mins, early: rec.early, late: rec.late || 0, dist: rec.dist == null ? null : rec.dist, outDist: dist, name: p.name, team: ent.name, prj: rec.prj || null, list: vis(mine) }); }
      if (same) return J(200, { ok: true, already: true, at: same.at, outAt: same.out ? same.out.at : null, early: same.early || 0, late: same.late || 0, dist: same.dist == null ? null : same.dist, name: p.name, team: ent.name, prj: same.prj || null, list: vis(mine) });
      const dv = clean(d.dev, 40), shared = !!dv && all.some(x => x.dev === dv && x.pid !== p.id), wd = attSch(ent).days.indexOf(attDow(day)) >= 0;
      const id = day.replace(/-/g, "") + "_" + now + "_" + crypto.randomBytes(3).toString("hex");
      const rec = { id, g: sc.g, pid: p.id, name: p.name, at: now, day, ll, acc, dist, dh, prj: pj, inside: true, chk: chk ? { by: chk.by, rg: chk.rg || "", edge: chk.edge || 0 } : null, sim, first, photo, dev: dv, late: wd && !mine.length ? attLate(ent, now) : 0, nth: mine.length + 1, wd, shared, ua: clean(d.ua, 60), link: tok.slice(0, 8), via: clean(r.label, 80) };
      for (const x of mine) if (x.early > 0) { x.early = 0; await A.setJSON("r_" + x.id, x); } /* انتقل إلى مشروع آخر: ليس انصرافاً مبكراً */
      await A.setJSON("r_" + id, rec); p.n = (p.n || 0) + 1; p.last = now; await A.setJSON(pk, p);
      return J(200, { ok: true, first, at: now, sim, dist, late: rec.late, name: p.name, team: ent.name, prj: pj, list: vis(mine.concat(rec)) });
    }
    // ===== تحويل روابط مواقع المشاريع إلى إحداثيات (عام · نطاقات Google فقط · مخزّن مؤقتاً) =====
    /* الحضور في رابط الاستشاري (عرض فقط): سجلات مشاريعه ومهندسيه فقط — بدون صور ولا إحداثيات ولا أسباب أعذار. لا يوجد أي إجراء كتابة بهذا الرابط */
    if (d.action === "att_view") { const r = /^[A-Za-z0-9_-]{16,64}$/.test(tok) ? await S.get(tok, { type: "json" }).catch(() => null) : null;
      if (!isCons(r) || r.revoked || r.exp < Date.now()) return J(403, { ok: false, error: "غير مصرح" });
      const from = String(d.from || ""), to = String(d.to || ""), ok = (x) => /^\d{4}-\d{2}-\d{2}$/.test(x) && !isNaN(Date.parse(x)), span = (Date.parse(to) - Date.parse(from)) / DAY;
      if (!ok(from) || !ok(to) || span < 0 || span > 62) return J(400, { ok: false, error: "فترة غير صالحة" });
      const A = attStore(), codes = await consCodes(r), me = attCons(r.scope.c), PE = (await attEnts()).filter(e => e.kind === "project");
      const ent = PE.find(e => e.cn && cNorm(e.cn) === cNorm(r.scope.c)) || (me.length < 3 ? null : PE.find(e => !e.cn && attCons(e.name) === me) || PE.find(e => { const m = attCons(e.name); return !e.cn && m.length >= 4 && ((" " + me + " ").includes(" " + m + " ") || (" " + m + " ").includes(" " + me + " ")); })) || null;
      const a = from.replace(/-/g, ""), b = to.replace(/-/g, ""), { blobs } = await A.list({ prefix: "r_" }), ks = (blobs || []).map(x => x.key).filter(k => { const x = k.slice(2, 10); return x >= a && x <= b; });
      const vid = (x) => crypto.createHash("sha1").update("v:" + x).digest("hex").slice(0, 12), mine = (x) => x.prj && codes.has(String(x.prj.c || "").trim()) && (!ent || x.g === ent.g);
      const RA = (await Promise.all(ks.map(k => A.get(k, { type: "json" }).catch(() => null)))).filter(Boolean), L = RA.filter(mine)
        .map(x => ({ id: vid(x.pid), day: x.day, name: x.name, at: x.at, late: x.late || 0, early: x.early || 0, mins: x.mins == null ? null : x.mins, dist: x.dist == null ? null : x.dist, prj: { c: x.prj.c, n: x.prj.n }, out: x.out ? { at: x.out.at, dist: x.out.dist == null ? null : x.out.dist } : null })).sort((x, y) => y.at - x.at);
      let since = null, people = null, exc = []; if (ent) { const { blobs: pb } = await A.list({ prefix: "p_" + ent.g + "_" }); const P = (await Promise.all((pb || []).map(x => A.get(x.key, { type: "json" }).catch(() => null)))).filter(x => x && x.at); if (P.length) since = attDay(Math.min(...P.map(x => x.at)));
        /* للتقرير الشهري: مهندسو جهته وأيام أعذارهم (بدون النوع أو السبب أو من اعتمدها)، وأيام حضورهم خارج مشاريعه حتى لا تُحسب غياباً */
        if (d.rep) { people = P.map(x => ({ id: vid(x.id), name: x.name, at: x.at })); const ids = new Set(P.map(x => x.id)), seen = new Set(L.map(x => x.id + x.day));
          exc = RA.filter(x => ids.has(x.pid) && !mine(x)).map(x => ({ id: vid(x.pid), name: x.name, day: x.day, o: 1 }));
          for (const { key: k } of (await A.list({ prefix: "x_" })).blobs || []) { const y = k.slice(2, 10), pid = k.slice(11); if (y >= a && y <= b && ids.has(pid)) exc.push({ id: vid(pid), name: P.find(x => x.id === pid).name, day: y.slice(0, 4) + "-" + y.slice(4, 6) + "-" + y.slice(6), o: 0 }); }
          exc = exc.filter(x => { const q = x.id + x.day; return seen.has(q) ? false : seen.add(q); }); } }
      const sc = attSch(ent); return J(200, { ok: true, list: L, ...(d.rep ? { people, exc } : {}), linked: !!ent, since, sch: { start: sc.start, end: sc.end, days: sc.days } }); }
    if (d.action === "geo_resolve") {
      if (!ADM && !(await LINK())) return J(403, { ok: false, error: "غير مصرح" });
      const urls = (Array.isArray(d.urls) ? d.urls : []).map(u => String(u || "").trim().replace(/&amp;/g, "&").slice(0, 600)).filter(u => /^https?:\/\//i.test(u)).slice(0, 25);
      const G = geoStore(), out = {}; let i = 0;
      const work = async () => { while (i < urls.length) { const u = urls[i++], k = "g2_" + crypto.createHash("sha1").update(u).digest("hex");
        let c = await G.get(k, { type: "json" }).catch(() => null);
        if (!c || (!c.ll && Date.now() - c.at > (d.retry && ADM ? 6e4 : 3 * DAY))) { let ll = null; try { ll = await geoResolve(u); } catch (e) {} c = { ll, at: Date.now() }; await G.setJSON(k, c).catch(() => {}); }
        out[u] = c.ll || null; } };
      await Promise.all([work(), work(), work(), work(), work(), work()]);
      return J(200, { ok: true, res: out });
    }
    // ===== تصحيح موقع مشروع يدوياً: القراءة للجميع · الحفظ للمسؤول =====
    // ===== مفتاح صور Google عالية الدقة (للمسؤول فقط · يُضبط في GMAPS_KEY) =====
    if (d.action === "gm_hd_key") {
      if (!ADM) return J(403, { ok: false, error: "للمسؤول فقط" });
      const k = String(process.env.GMAPS_KEY || "").trim(); if (!k) return J(200, { ok: false, error: "لم يُضبط مفتاح Google بعد — أضفه في إعدادات Netlify باسم GMAPS_KEY" });
      const HD_DAY = 10, dk = "hd_" + new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10), G = geoStore();
      const used = +((await G.get(dk, { type: "json" }).catch(() => null)) || {}).n || 0;
      if (d.peek) return J(200, { ok: true, used, max: HD_DAY });
      if (used >= HD_DAY) return J(200, { ok: false, error: "تم استخدام الحد اليومي للصور عالية الدقة (" + HD_DAY + " مرات) — يتجدد غدًا" });
      await G.setJSON(dk, { n: used + 1 }).catch(() => {});
      return J(200, { ok: true, key: k, used: used + 1, max: HD_DAY, tiles: 300 });
    }
    // ===== صور التقارير المختارة لكل مشروع (حتى 4، بالترتيب) — مصدر واحد يقرؤه كل التقارير =====
    if (d.action === "pick_get" && !ADM && !(await LINK())) return J(403, { ok: false, error: "غير مصرح" });
    if (d.action === "pick_get") { const m = (await pickStore().get("map", { type: "json" }).catch(() => null)) || {}; return J(200, { ok: true, map: m }); }
    if (d.action === "pick_put") {
      { const l = ADM ? null : await LINK(); if (!ADM && !(l && !l.scope)) return J(403, { ok: false, error: "غير مصرح" }); }
      const tag = clean(d.tag, 40); if (!/^reef_[a-z0-9_]{2,30}$/.test(tag) || /_pick$/.test(tag)) return J(400, { error: "وسم المشروع غير صالح" });
      const ids = (Array.isArray(d.picked) ? d.picked : []).map(x => String(x || "")).filter(x => /^[A-Za-z0-9_\-\/.]{3,200}$/.test(x));
      const L = [...new Set(ids)].slice(0, 4), P = pickStore(), m = (await P.get("map", { type: "json" }).catch(() => null)) || {};
      if (L.length) m[tag] = { p: L, at: Date.now() }; else delete m[tag];
      await P.setJSON("map", m); return J(200, { ok: true, picked: L.length });
    }
    if (d.action === "geo_fix_get" && !ADM && !(await LINK())) return J(403, { ok: false, error: "غير مصرح" });
    if (d.action === "geo_fix_get") { const f = (await geoStore().get("fix", { type: "json" }).catch(() => null)) || {}; return J(200, { ok: true, fix: f }); }
    if (d.action === "geo_fix_put") {
      if (!ADM) return J(403, { ok: false, error: "التعديل للمسؤول فقط" });
      const code = clean(d.code, 30); if (!code) return J(400, { error: "كود المشروع مطلوب" });
      const G = geoStore(), f = (await G.get("fix", { type: "json" }).catch(() => null)) || {};
      if (d.ll === null) delete f[code];
      else { const a = +(d.ll && d.ll[0]), b = +(d.ll && d.ll[1]); if (!(a > 10 && a < 35 && b > 30 && b < 60)) return J(400, { error: "إحداثيات خارج المملكة" }); f[code] = [Math.round(a * 1e6) / 1e6, Math.round(b * 1e6) / 1e6, Date.now()]; }
      await G.setJSON("fix", f); return J(200, { ok: true, fix: f });
    }
    // ===== آخر نسخة من المحفظة المرفوعة: يقرؤها الزائر برابط صالح (أو المسؤول بالمفتاح) =====
    if (d.action === "pf_get") {
      let ok = false;
      let lk = null;
      if (/^[A-Za-z0-9_-]{16,64}$/.test(tok)) { const r = await S.get(tok, { type: "json" }); ok = !!(r && !r.revoked && r.exp >= Date.now() && !(r.scope && r.scope.v === "att")); if (ok) lk = r; }
      if (!ok && ADM) ok = true;
      if (!ok) return J(403, { ok: false, error: "غير مصرح" });
      const P = pfStore(); const meta = await P.get("meta", { type: "json" });
      if (!meta) return J(200, { ok: true, none: true });
      if (d.since && String(d.since) === String(meta.at)) return J(200, { ok: true, same: true, at: meta.at });
      let pf = await P.get("pf", { type: "json" });
      if (pf && isCons(lk)) pf = consPf(pf, lk.scope.c);
      // ضغط الرد (حد Netlify للرد ~6MB): يفكّه المتصفح بـ DecompressionStream
      if (d.gzok && pf) return J(200, { ok: true, at: meta.at, gz: zlib.gzipSync(Buffer.from(JSON.stringify(pf))).toString("base64") });
      return J(200, { ok: true, pf });
    }
    if ((d.action === "pm_put" || d.action === "pm_hist" || d.action === "pm_ver" || d.action === "tdr_lib_info") && !ADM) return J(403, { ok: false, error: "للمسؤول فقط" });
    if ((d.action === "pm_get" || d.action === "pe_get") && !ADM && !(await LINK())) return J(403, { ok: false, error: "غير مصرح" });
    if (d.action === "pm_put") {
      const M = d.d; if (!M || typeof M !== "object" || !Array.isArray(M.phases)) return J(400, { error: "بيانات الخريطة غير صالحة" });
      const body = JSON.stringify(M); if (body.length > 4000000) return J(413, { error: "حجم الخريطة كبير" });
      const at = String(d.at || new Date().toISOString()); if (isNaN(Date.parse(at))) return J(400, { error: "تاريخ غير صالح" });
      const P = pfStore(); const m = await P.get("pm_meta", { type: "json" });
      if (m && !d.force && Date.parse(m.at) >= Date.parse(at)) return J(200, { ok: true, kept: true, at: m.at });
      const hk = "pmh_" + Date.now(); await P.setJSON(hk, { at, by: clean(d.by, 60), d: M });
      const hist = ((m && m.hist) || []).concat([{ k: hk, at, by: clean(d.by, 60) }]); while (hist.length > 30) { const old = hist.shift(); try { await P.delete(old.k); } catch (e) {} }
      await P.setJSON("pm", { at, d: M }); await P.setJSON("pm_meta", { at, hist }); return J(200, { ok: true, at });
    }
    if (d.action === "pm_hist") { const m = await pfStore().get("pm_meta", { type: "json" }); return J(200, { ok: true, list: ((m && m.hist) || []).slice().reverse() }); }
    if (d.action === "pm_ver") { const k = clean(d.k, 40); if (!/^pmh_\d+$/.test(k)) return J(400, { error: "نسخة غير صالحة" }); const v = await pfStore().get(k, { type: "json" }); return J(200, { ok: !!v, d: v && v.d, at: v && v.at }); }
    if (d.action === "pm_get") {
      const P = pfStore(); const m = await P.get("pm_meta", { type: "json" });
      if (!m) return J(200, { ok: true, none: true });
      if (d.since && String(d.since) === String(m.at)) return J(200, { ok: true, same: true, at: m.at });
      const pm = await P.get("pm", { type: "json" }); return J(200, { ok: true, at: m.at, d: (pm && pm.d) || null });
    }
    if (d.action === "pe_get") {
      const P = pfStore(); const m = await P.get("pe_meta", { type: "json" });
      if (!m) return J(200, { ok: true, none: true });
      if (d.since && String(d.since) === String(m.at)) return J(200, { ok: true, same: true, at: m.at });
      const pe = await P.get("pe", { type: "json" }); return J(200, { ok: true, at: m.at, edits: (pe && pe.edits) || {} });
    }
    // ===== مكتبة الكراسات المرجعية (خاصة: تُخزَّن في Blobs ولا تُنشر مع الموقع) — القائمة فقط متاحة =====
    if (d.action === "tdr_lib_info") { const m = await tdrStore().get("meta", { type: "json" }); return J(200, { ok: true, meta: m || null }); }
    // ===== أسباب التأخر (قراءة فقط) لزوار روابط الاستعراض الصالحة =====
    if (d.action === "rs_pub") {
      if (!/^[A-Za-z0-9_-]{16,64}$/.test(tok)) return J(403, { ok: false });
      const r = await S.get(tok, { type: "json" }).catch(() => null);
      if (!r || r.revoked || r.exp < Date.now()) return J(403, { ok: false });
      const m = (await mtStore().get("rsn", { type: "json" }).catch(() => null)) || {}, out = {}, cs = isCons(r) ? await consCodes(r) : null;
      Object.keys(m).forEach(k => { if (cs && !cs.has(String(k).trim())) return; const o = m[k]; if (o && typeof o === "object") out[k] = { t: String(o.t || ""), b: o.b == null ? null : String(o.b) }; });
      return J(200, { ok: true, map: out });
    }
    // ===== عمليات الإدارة (تتطلب المفتاح) =====
    if (!process.env.SHARE_ADMIN_KEY) return J(500, { error: "لم يُضبط مفتاح الإدارة SHARE_ADMIN_KEY في إعدادات Netlify" });
    if (!ADM) return J(403, { error: "غير مصرح — سجّل الدخول أولاً" });
    /* ملف المحفظة الأصلي (Excel) — يُخزَّن على أجزاء لأن حد الطلب ٦ ميجابايت */
    if (d.action === "pf_orig_put") {
      const n = Math.max(1, Math.min(20, parseInt(d.n, 10) || 1)), i = parseInt(d.i, 10), id = clean(d.id, 20), data = String(d.data || "");
      if (!(i >= 0 && i < n) || !/^[A-Za-z0-9+/=]+$/.test(data) || data.length > 3200000) return J(400, { error: "جزء غير صالح" });
      const P = pfStore(); await P.setJSON("orig_" + id + "_" + i, { d: data });
      if (i === n - 1) { const old = await P.get("orig_meta", { type: "json" }); await P.setJSON("orig_meta", { id, n, name: clean(d.name, 160), at: +d.at || Date.now(), sz: +d.sz || 0, up: Date.now() });
        if (old && old.id && old.id !== id) { for (let k = 0; k < (old.n || 0); k++) { try { await P.delete("orig_" + old.id + "_" + k); } catch (e) {} } } }
      return J(200, { ok: true });
    }
    if (d.action === "pf_orig_meta") { const m = await pfStore().get("orig_meta", { type: "json" }); return J(200, { ok: true, meta: m || null }); }
    if (d.action === "pf_orig_get") { const P = pfStore(), m = await P.get("orig_meta", { type: "json" }); if (!m) return J(404, { error: "لا يوجد ملف" }); const i = parseInt(d.i, 10);
      if (!(i >= 0 && i < m.n)) return J(400, { error: "جزء غير صالح" }); const v = await P.get("orig_" + m.id + "_" + i, { type: "json" }); if (!v) return J(404, { error: "جزء مفقود" }); return J(200, { ok: true, data: v.d, n: m.n }); }
    if (d.action === "tdr_lib_put") {
      const b64 = String(d.data || ""); if (b64.length < 100 || b64.length > 5000000) return J(400, { error: "ملف المكتبة غير صالح" });
      let arr, std = null; try { const o = JSON.parse(zlib.gunzipSync(Buffer.from(b64, "base64")).toString("utf8")); arr = Array.isArray(o) ? o : (o && o.refs); std = (o && !Array.isArray(o) && o.std) || null; } catch (e) { return J(400, { error: "تعذّر قراءة ملف المكتبة" }); }
      if (!Array.isArray(arr) || !arr.length || !arr.every(r => r && typeof r.project === "string" && typeof r.scope === "string")) return J(400, { error: "صيغة المكتبة غير صحيحة" });
      const T = tdrStore(); await T.setJSON("lib", { gz: b64 });
      const stdN = std ? Object.fromEntries(Object.entries(std).map(([k, g]) => [k, (g || []).reduce((n, x) => n + ((x && x.items) || []).length, 0)])) : {};
      const meta = { at: Date.now(), count: arr.length, std: stdN, list: arr.map(r => ({ id: String(r.id || "").slice(0, 8), project: r.project.slice(0, 200), sector: String(r.sector || "").slice(0, 60), type: String(r.type || "").slice(0, 4) })) };
      await T.setJSON("meta", meta); return J(200, { ok: true, count: arr.length });
    }
    if (d.action === "tdr_lib_get") {
      const id = clean(d.id, 8); const v = await tdrStore().get("lib", { type: "json" }); if (!v || !v.gz) return J(404, { error: "المكتبة غير مرفوعة" });
      let arr = [], std = null; try { const o = JSON.parse(zlib.gunzipSync(Buffer.from(v.gz, "base64")).toString("utf8")); arr = Array.isArray(o) ? o : (o.refs || []); std = Array.isArray(o) ? null : (o.std || null); } catch (e) { return J(500, { error: "تعذّر قراءة المكتبة" }); }
      if (d.std) return J(200, { ok: true, std: std || {} });
      const r = arr.find(x => String(x.id) === id); if (!r) return J(404, { error: "الكراسة غير موجودة" });
      return J(200, { ok: true, ref: { id: r.id, project: r.project, sector: r.sector, type: r.type, scope: r.scope || "", boq: r.boq || [], special: r.special || "", place: r.place || "", phases: r.phases_tbl || r.phases_txt || "" } });
    }
    if (d.action === "tdr_lib_del") { const T = tdrStore(); await T.delete("lib"); await T.delete("meta"); return J(200, { ok: true }); }
    if (d.action === "att_list") { const A = attStore(), from = String(d.from || attDay()).replace(/-/g, ""), to = String(d.to || d.from || attDay()).replace(/-/g, "");
      if (!/^\d{8}$/.test(from) || !/^\d{8}$/.test(to)) return J(400, { error: "تاريخ غير صالح" });
      const { blobs } = await A.list({ prefix: "r_" }); const ks = (blobs || []).map(b => b.key).filter(k => { const x = k.slice(2, 10); return x >= from && x <= to; }).slice(-1500);
      const L = (await Promise.all(ks.map(k => A.get(k, { type: "json" }).catch(() => null)))).filter(Boolean).sort((a, b) => b.at - a.at);
      if (!d.photos) L.forEach(x => { delete x.photo; if (x.out) delete x.out.photo; });
      const { blobs: xb } = await A.list({ prefix: "x_" }); const xk = (xb || []).map(b => b.key).filter(k => { const x = k.slice(2, 10); return x >= from && x <= to; }).slice(-3000);
      const X = (await Promise.all(xk.map(k => A.get(k, { type: "json" }).catch(() => null)))).filter(Boolean);
      return J(200, { ok: true, list: L, exc: X }); }
    /* الإجازات والأعذار: x_<يوم>_<الشخص> — لا يُحتسب غائباً في أيامها */
    if (d.action === "att_exc_put") { const A = attStore(), pid = clean(d.pid, 40), g = parseInt(d.g, 10); if (!/^\d{1,2}_[0-9a-f]{20}$/.test(pid)) return J(400, { error: "معرّف غير صالح" });
      const from = String(d.from || ""), to = String(d.to || d.from || ""); if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || to < from) return J(400, { error: "تاريخ غير صالح" });
      const TY = ["إجازة", "مهمة عمل", "عذر طبي", "استئذان", "عذر آخر"], type = TY.includes(d.type) ? d.type : "عذر آخر", ent = (await attEnts()).find(x => x.g === g), days = ent ? ent.days : ATT_SCH.days;
      const o = { pid, g, name: mtL(d.name, 80), type, note: mtL(d.note, 300), by: mtL(d.by, 80), at: Date.now() }; let n = 0;
      for (let t = Date.parse(from + "T12:00:00Z"), e = Date.parse(to + "T12:00:00Z"); t <= e && n < 62; t += 864e5) { const day = new Date(t).toISOString().slice(0, 10); if (days.indexOf(attDow(day)) < 0) continue;
        await A.setJSON("x_" + day.replace(/-/g, "") + "_" + pid, Object.assign({ day }, o)); n++; }
      return J(200, { ok: true, n }); }
    if (d.action === "att_exc_del") { const pid = clean(d.pid, 40), day = String(d.day || ""); if (!/^\d{1,2}_[0-9a-f]{20}$/.test(pid) || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return J(400, { error: "معرّف غير صالح" });
      await attStore().delete("x_" + day.replace(/-/g, "") + "_" + pid); return J(200, { ok: true }); }
    /* تصحيح يدوي من الإدارة (نسيان تسجيل الحضور أو الانصراف) — يُوسَم «يدوي» مع السبب ومن عدّله */
    if (d.action === "att_fix") { const A = attStore(), note = mtL(d.note, 300), by = mtL(d.by, 80); if (note.length < 3 || by.length < 2) return J(400, { error: "اكتب سبب التعديل واسمك" });
      const E = await attEnts(), tIn = attHM(d.in, ""), tOut = attHM(d.out, ""); let rec;
      if (d.id) { const id = clean(d.id, 60); if (!/^\d{8}_\d{10,14}_[0-9a-f]{6}$/.test(id)) return J(400, { error: "معرّف غير صالح" }); rec = await A.get("r_" + id, { type: "json" }); if (!rec) return J(404, { error: "السجل غير موجود" }); }
      else { const pid = clean(d.pid, 40), day = String(d.day || ""), g = parseInt(d.g, 10); if (!/^\d{1,2}_[0-9a-f]{20}$/.test(pid) || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !tIn) return J(400, { error: "بيانات غير مكتملة" });
        const pp = await A.get("p_" + pid, { type: "json" }); if (!pp) return J(404, { error: "الشخص غير موجود" });
        const at = Date.parse(day + "T" + tIn + ":00+03:00"), id = day.replace(/-/g, "") + "_" + at + "_" + crypto.randomBytes(3).toString("hex");
        rec = { id, g, pid, name: pp.name, at, day, prj: pp.prj || null, inside: true, first: false, sim: null, wd: true, link: "", via: "تسجيل يدوي" }; pp.n = (pp.n || 0) + 1; await A.setJSON("p_" + pid, pp); }
      const ent = E.find(x => x.g === rec.g) || ATT_DEF[0];
      if (tIn) { rec.at = Date.parse(rec.day + "T" + tIn + ":00+03:00"); }
      rec.wd = attSch(ent).days.indexOf(attDow(rec.day)) >= 0; rec.late = rec.wd && !(rec.nth > 1) ? attLate(ent, rec.at) : 0;
      if (tOut) { const oa = Date.parse(rec.day + "T" + tOut + ":00+03:00"); if (oa <= rec.at) return J(400, { error: "وقت الانصراف يجب أن يكون بعد الحضور" });
        rec.out = Object.assign({}, rec.out || {}, { at: oa }); rec.early = attEarly(ent, oa); rec.mins = Math.round((oa - rec.at) / 60000); }
      rec.manual = (rec.manual || []).concat([{ by, note, at: Date.now(), in: tIn || null, out: tOut || null }]).slice(-10);
      await A.setJSON("r_" + rec.id, rec); return J(200, { ok: true, rec }); }
    if (d.action === "att_ents") { return J(200, { ok: true, ents: await attEnts(), pr: await attPrjR() }); }
    if (d.action === "att_prjr_put") { const o = {}; for (const [c, v] of Object.entries(d.pr && typeof d.pr === "object" ? d.pr : {}).slice(0, 200)) { const k = mtL(c, 40), m = Math.round(+v); if (!/^[A-Za-z0-9][A-Za-z0-9 ._\/-]*$/.test(k) || !(m >= 100 && m <= ATT_PRJ_MAX)) return J(400, { error: "النطاق يجب أن يكون بين 100 م و100 كم" }); o[k] = m; }
      await attStore().setJSON("prj_r", o); return J(200, { ok: true, pr: o }); }
    if (d.action === "att_ents_put") { const L = (Array.isArray(d.ents) ? d.ents : []).slice(0, 30).map(x => ({ g: parseInt(x && x.g, 10), name: mtL(x && x.name, 60), kind: (x && x.kind) === "project" ? "project" : "office", cn: (x && x.kind) === "project" ? mtL(x && x.cn, 120) : "",
        r: Math.max(30, Math.min((x && x.kind) === "project" ? ATT_PRJ_MAX : ATT_OFF_R, parseInt(x && x.r, 10) || ((x && x.kind) === "project" ? ATT_PRJ_R : 200))), rv: 3, ll: attLL(x && x.ll), place: mtL(x && x.place, 120), ...attSch(x) })).filter(x => x.g >= 1 && x.g <= 99 && x.name);
      if (!L.length || new Set(L.map(x => x.g)).size !== L.length) return J(400, { error: "بيانات الجهات غير صالحة" }); await attStore().setJSON("ents", L); return J(200, { ok: true, ents: L }); }
    /* مواقع المشاريع لروابط الحضور: تصل مع كل رفع للمحفظة. at = وقت نسخة المحفظة (نسخة أقدم من جهاز آخر لا تستبدل الأحدث)
       موقع تغيّر في الملف بعد تصحيح يدوي من الخريطة ← يُعتمد الملف ويُلغى التصحيح القديم */
    if (d.action === "att_prj_put") { const A = attStore(), G = geoStore(), at = isNaN(Date.parse(d.at)) ? 0 : Date.parse(d.at), M = (await A.get("prj_meta", { type: "json" }).catch(() => null)) || {};
      if (M.at && at < M.at && !d.force) return J(200, { ok: true, kept: true, at: M.at });
      const old = new Map(((await A.get("prj", { type: "json" }).catch(() => null)) || []).map(x => [x.c, x])), fx = (await G.get("fix", { type: "json" }).catch(() => null)) || {}, dropped = [], changed = [], fixed = []; let fc = false;
      const L = (Array.isArray(d.list) ? d.list : []).slice(0, 3000).map(x => ({ c: mtL(x && x.c, 40), n: mtL(x && x.n, 200), ll: attLL(x && x.ll), rg: mtL(x && x.rg, 80), k: x && x.k ? crypto.createHash("sha1").update(String(x.k).slice(0, 2000)).digest("hex").slice(0, 16) : "", w: !!(x && x.w) })).filter(x => x.c && x.n);
      for (const x of L) { const o = old.get(x.c), w = x.w; delete x.w; if (w && !x.ll && o && o.ll && o.k === x.k) x.ll = o.ll; /* رابط لم يتغيّر وتعذّرت قراءته الآن: يبقى موقعه المعروف */
        const f = attLL(fx[x.c]), was = f || (o && o.ll) || null;
        if (f && x.ll && o && o.k && o.k !== x.k && at > (+fx[x.c][2] || 0)) { delete fx[x.c]; fc = true; dropped.push(x.c); }
        const f2 = attLL(fx[x.c]), now = f2 || x.ll, mv = was && now ? attMeters(was, now) : null;
        if (o && (mv == null ? !!was !== !!now : mv > 1)) changed.push({ c: x.c, n: x.n, m: mv, ll: now });
        if (f2 && x.ll) { const m = attMeters(f2, x.ll); if (m > 100) fixed.push({ c: x.c, n: x.n, m }); } }
      if (fc) await G.setJSON("fix", fx); await A.setJSON("prj", L); if (at) await A.setJSON("prj_meta", { at });
      return J(200, { ok: true, n: L.length, ll: L.filter(x => x.ll || attLL(fx[x.c])).length, changed, dropped, fixed, fix: fx }); }
    if (d.action === "att_people") { const A = attStore(), { blobs } = await A.list({ prefix: "p_" });
      const L = (await Promise.all((blobs || []).map(b => A.get(b.key, { type: "json" }).catch(() => null)))).filter(Boolean).map(p => ({ id: p.id, g: p.g, name: p.name, ref: p.ref, at: p.at, last: p.last || null, n: p.n || 0, home: p.home || null, prj: p.prj || null, prjs: p.prjs || (p.prj ? [p.prj] : []) }));
      return J(200, { ok: true, list: L, ents: await attEnts() }); }
    /* حذف شخص: all=0 الشخص فقط (صورته وموقعه المرجعي) · all=1 معه كل سجلات حضوره وأعذاره — على دفعات (more ← نفس الطلب مع after) والشخص يُحذف آخراً */
    if (d.action === "att_pdel") { const id = clean(d.id, 40), A = attStore(), t0 = Date.now(); if (!/^\d{1,2}_[0-9a-f]{20}$/.test(id)) return J(400, { error: "معرّف غير صالح" });
      let n = 0; if (d.all) { const after = clean(d.after, 60), ks = ((await A.list({ prefix: "r_" })).blobs || []).map(b => b.key).filter(k => k > after).sort();
        for (let i = 0; i < ks.length; i += 40) { const part = ks.slice(i, i + 40), V = await Promise.all(part.map(k => A.get(k, { type: "json" }))), del = part.filter((k, q) => V[q] && V[q].pid === id);
          await Promise.all(del.map(k => A.delete(k))); n += del.length; if (Date.now() - t0 > 5000 && i + 40 < ks.length) return J(200, { ok: true, n, more: true, after: part[part.length - 1] }); }
        const xs = ((await A.list({ prefix: "x_" })).blobs || []).map(b => b.key).filter(k => k.slice(11) === id); for (let i = 0; i < xs.length; i += 40) await Promise.all(xs.slice(i, i + 40).map(k => A.delete(k))); }
      await A.delete("p_" + id); return J(200, { ok: true, n }); }
    if (d.action === "att_rdel") { const id = clean(d.id, 60), A = attStore(); if (!/^\d{8}_\d{10,14}_[0-9a-f]{6}$/.test(id)) return J(400, { error: "معرّف غير صالح" }); const rec = await A.get("r_" + id, { type: "json" }).catch(() => null); await A.delete("r_" + id);
      if (rec && rec.pid) { const p = await A.get("p_" + rec.pid, { type: "json" }).catch(() => null); if (p) { p.n = Math.max(0, (p.n || 0) - 1); if (p.last === rec.at) p.last = null; await A.setJSON("p_" + rec.pid, p); } } return J(200, { ok: true }); }
    if (d.action === "mt_put") { const M = mtStore(), x = mtClean(d.rec); if (!/^m\d{10,14}$/.test(x.id)) return J(400, { error: "معرّف غير صالح" });
      const old = await M.get("m_" + x.id, { type: "json" }).catch(() => null); if (old) { x.created = old.created || x.created; if (!x.audioUrl && old.audioUrl && !d.dropAudio) x.audioUrl = old.audioUrl; }
      await M.setJSON("m_" + x.id, x);
      const idx = ((await M.get("idx", { type: "json" }).catch(() => null)) || []).filter(y => y && y.id !== x.id); idx.push(mtSum(x)); await M.setJSON("idx", idx.slice(-2000));
      const ppl = (await M.get("people", { type: "json" }).catch(() => null)) || [], seen = new Set(ppl);
      x.min.att.concat(...x.min.dec.map(z => mtSplit(z.owner)), ...x.min.prev.map(z => mtSplit(z.owner))).forEach(n => { n = mtL(n, 80); if (n.length > 1 && !seen.has(n) && MT_DEPTS.indexOf(n) < 0 && n !== "غير محدد") { seen.add(n); ppl.push(n); } });
      await M.setJSON("people", ppl.slice(-800)); return J(200, { ok: true, upd: x.upd, audioUrl: x.audioUrl }); }
    if (d.action === "mt_list") { const M = mtStore(); const [idx, ppl] = await Promise.all([M.get("idx", { type: "json" }).catch(() => null), M.get("people", { type: "json" }).catch(() => null)]);
      return J(200, { ok: true, list: (idx || []).sort((a, b) => b.created - a.created), people: ppl || [], depts: MT_DEPTS }); }
    if (d.action === "mt_get") { const id = clean(d.id, 20); if (!/^m\d{10,14}$/.test(id)) return J(400, { error: "معرّف غير صالح" });
      const x = await mtStore().get("m_" + id, { type: "json" }); return x ? J(200, { ok: true, rec: x }) : J(404, { error: "غير موجود" }); }
    if (d.action === "mt_del") { const id = clean(d.id, 20); if (!/^m\d{10,14}$/.test(id)) return J(400, { error: "معرّف غير صالح" }); const M = mtStore();
      await M.delete("m_" + id); const idx = ((await M.get("idx", { type: "json" }).catch(() => null)) || []).filter(y => y && y.id !== id); await M.setJSON("idx", idx); return J(200, { ok: true }); }
    if (d.action === "mt_cal_get") { const c = await mtStore().get("cal", { type: "json" }).catch(() => null); return J(200, { ok: true, cal: c || null }); }
    if (d.action === "mt_cal_put") { const v = Array.isArray(d.v) ? d.v.slice(0, 3000) : null; if (!v) return J(400, { error: "بيانات غير صالحة" });
      const str = JSON.stringify(v); if (str.length > 2000000) return J(413, { error: "حجم التقويم كبير" });
      const t = Math.min(Date.now(), +d.t || Date.now()); await mtStore().setJSON("cal", { t, v: JSON.parse(str.replace(/[<>]/g, " ")) }); return J(200, { ok: true, t }); }
    if (d.action === "rs_get") { const m = await mtStore().get("rsn", { type: "json" }).catch(() => null); return J(200, { ok: true, map: m || {} }); }
    if (d.action === "rs_put") { const code = mtL(d.code, 40); if (!code) return J(400, { error: "كود غير صالح" }); const M = mtStore(), m = (await M.get("rsn", { type: "json" }).catch(() => null)) || {};
      const t = mtT(d.text, 600).trim(), b = mtT(d.base, 2000).replace(/\s+/g, " ").trim(); if (t || d.keepEmpty) m[code] = { t, b }; else delete m[code]; await M.setJSON("rsn", m); return J(200, { ok: true }); }
    if (d.action === "mt_people") { const M = mtStore(); let ppl = (await M.get("people", { type: "json" }).catch(() => null)) || [];
      const add = (Array.isArray(d.add) ? d.add : []).slice(0, 200).map(n => mtL(n, 80)).filter(n => n.length > 1 && MT_DEPTS.indexOf(n) < 0), del = (Array.isArray(d.del) ? d.del : []).slice(0, 50).map(n => mtL(n, 80));
      ppl = ppl.filter(n => del.indexOf(n) < 0); add.forEach(n => { if (ppl.indexOf(n) < 0) ppl.push(n); }); await M.setJSON("people", ppl.slice(-800)); return J(200, { ok: true, people: ppl, depts: MT_DEPTS }); }
    if (d.action === "fv_del") { const id = clean(d.id, 40); if (!/^[A-Za-z0-9]{8,40}$/.test(id)) return J(400, { error: "معرّف غير صالح" }); await fvStore().delete("fv_" + id); return J(200, { ok: true }); }

    if (d.action === "create") {
      const token = crypto.randomBytes(18).toString("base64url");
      const r = { token, label: clean(d.label) || "رابط مشاركة", created: Date.now(), exp: expiryFrom(d), revoked: false, views: 0, scope: cleanScope(d.scope) };
      await S.setJSON(token, r); return J(200, { ok: true, link: view(r) });
    }
    if (d.action === "pf_meta") { const m = await pfStore().get("meta", { type: "json" }); const e = await pfStore().get("pe_meta", { type: "json" }); return J(200, { ok: true, meta: m || null, pe: e || null }); }
    if (d.action === "pf_put") {
      let pf = d.pf;
      if (d.gz) { try { pf = JSON.parse(zlib.gunzipSync(Buffer.from(String(d.gz), "base64")).toString("utf8")); } catch (e) { return J(400, { error: "تعذّر فك ضغط بيانات المحفظة" }); } } if (!pf || !Array.isArray(pf.data) || !pf.data.length || pf.data.length > 2000) return J(400, { error: "بيانات المحفظة غير صالحة" });
      const P = pfStore(); const meta = await P.get("meta", { type: "json" });
      if (meta && !d.force && Date.parse(meta.at) >= Date.parse(pf.at)) return J(200, { ok: true, kept: true, at: meta.at });
      const rec = { name: clean(pf.name, 160), sheet: clean(pf.sheet, 80), at: String(pf.at || new Date().toISOString()), data: pf.data, cancelled: Array.isArray(pf.cancelled) ? pf.cancelled.slice(0, 2000) : [] };
      if (pf.stg && Array.isArray(pf.stg.rows) && pf.stg.rows.length <= 3000) rec.stg = pf.stg;
      if (pf.pay && Array.isArray(pf.pay.rows) && pf.pay.rows.length <= 10000) rec.pay = pf.pay;
      if (typeof pf.capBudget === "number" && pf.capBudget > 0 && pf.capBudget < 1e12) rec.capBudget = pf.capBudget;
      await P.setJSON("pf", rec); await P.setJSON("meta", { at: rec.at, name: rec.name, n: rec.data.length }); return J(200, { ok: true, at: rec.at });
    }
    if (d.action === "pe_put") {
      const E = d.edits; if (!E || typeof E !== "object" || Array.isArray(E)) return J(400, { error: "تعديلات غير صالحة" });
      const body = JSON.stringify(E); if (body.length > 2000000) return J(413, { error: "حجم التعديلات كبير" });
      const at = String(d.at || new Date().toISOString()); if (isNaN(Date.parse(at))) return J(400, { error: "تاريخ غير صالح" });
      const P = pfStore(); const m = await P.get("pe_meta", { type: "json" });
      if (m && !d.force && Date.parse(m.at) >= Date.parse(at)) return J(200, { ok: true, kept: true, at: m.at });
      await P.setJSON("pe", { at, edits: E }); await P.setJSON("pe_meta", { at, n: Object.keys(E).length }); return J(200, { ok: true, at });
    }
    if (d.action === "list") {
      const { blobs } = await S.list();
      const A = actStore();
      const all = (await Promise.all((blobs || []).map(async b => { const r = await S.get(b.key, { type: "json" }); if (!r) return null;
        const [ss, v, o] = await Promise.all([A.get("s_" + b.key, { type: "json" }).catch(() => null), A.get("v_" + b.key, { type: "json" }).catch(() => null), A.get("o_" + b.key, { type: "json" }).catch(() => null)]);
        return view(r, { s: ss, v, o }); }))).filter(Boolean).sort((a, b) => b.created - a.created);
      return J(200, { ok: true, links: all });
    }
    const r = tok ? await S.get(tok, { type: "json" }) : null;
    if (!r) return J(404, { error: "الرابط غير موجود" });
    if (d.action === "extend") { r.exp = d.until ? expiryFrom(d) : expiryFrom(d, Math.max(Date.now(), r.exp)); r.revoked = false; await S.setJSON(tok, r); return J(200, { ok: true, link: await viewA(tok, r) }); }
    if (d.action === "revoke") { r.revoked = true; r.revokedAt = Date.now(); await S.setJSON(tok, r); return J(200, { ok: true, link: await viewA(tok, r) }); }
    if (d.action === "restore") { r.revoked = false; await S.setJSON(tok, r); return J(200, { ok: true, link: await viewA(tok, r) }); }
    if (d.action === "rename") { r.label = clean(d.label) || r.label; await S.setJSON(tok, r); return J(200, { ok: true, link: await viewA(tok, r) }); }
    if (d.action === "delete") { await S.delete(tok); try { await actStore().delete("s_" + tok); await actStore().delete("v_" + tok); } catch (e) {} return J(200, { ok: true }); }
    return J(400, { error: "إجراء غير معروف" });
  } catch (err) {
    return J(500, { error: "تعذّر الوصول لمخزن الروابط: " + String(err && err.message || err).slice(0, 200) });
  }
};
