import AUTH from "../lib/auth.cjs";
// netlify/functions/ask-ai-background.mjs
// مساعد ريف — الطلبات الطويلة («الوكيل» و«كراسة الشروط»): دالة خلفية (صيغة v2) لا تُقيَّد بمهلة الدوال العادية.
// تسجّل «بدأت» فور التشغيل، ثم النتيجة، في Netlify Blobs (متجر reef-ai)، والصفحة تسحبها عبر ai-job.
// وضع الكراسة: يختار أقرب الكراسات السابقة من «المكتبة المرجعية» الخاصة (متجر reef-tdr) ويرسل مقتطفاتها للنموذج.
import { getStore } from "@netlify/blobs";
import zlib from "node:zlib";
import core from "./ask-ai.js";
import * as KB from "../lib/kb.mjs";
const store = () => getStore({ name: "reef-ai", consistency: "strong" });
const TN = { con: "المشاريع الإنشائية", sup: "التوريد", svc: "أعمال الخدمات", cns: "الخدمات الاستشارية", dir: "الاتفاق المباشر" };
let LIB = null, LIB_AT = 0;
async function lib() {
  if (LIB && Date.now() - LIB_AT < 600000) return LIB;
  try { const v = await getStore({ name: "reef-tdr", consistency: "strong" }).get("lib", { type: "json" }); const o = v && v.gz ? JSON.parse(zlib.gunzipSync(Buffer.from(v.gz, "base64")).toString("utf8")) : []; LIB = Array.isArray(o) ? o : (o.refs || []); }
  catch (e) { LIB = []; }
  LIB_AT = Date.now(); return LIB;
}
const STOP = new Set("من في على الى إلى مع عن وفق التي الذي هذا هذه ذلك تلك كل او أو ثم بين حتى عند بعد قبل خلال لدى منطقه منطقة بمنطقه بمنطقة مشروع المشروع مشاريع وزاره وزارة البيئه المياه الزراعه يتم يجب يلتزم المتعاقد المقاول الجهه الجهة اعمال الأعمال".split(" "));
const norm = s => String(s || "").replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");
const toks = s => { const o = new Set(); norm(s).split(/[^ء-يa-zA-Z0-9]+/).forEach(w => { if (w.length < 3) return; let x = w.replace(/^(وال|بال|كال|فال|لل|ال)/, ""); if (x.length < 3) x = w; if (!STOP.has(w) && !STOP.has(x)) o.add(x); }); return o; };
const TYPE_BY_NAME = Object.fromEntries(Object.entries(TN).map(([k, v]) => [v, k]));
export function pick(L, brief, ids) {
  const typeName = String(brief["نوع_الكراسة"] || "").replace(/^كراسة\s*/, "").trim(), type = TYPE_BY_NAME[typeName] || "";
  const sector = norm(brief["القطاع"] || "").replace(/^قطاع\s*/, "");
  const q = toks([brief["اسم_المنافسة"], brief["وصف_المشروع"], brief["القطاع"]].join(" ")), qn = toks(brief["اسم_المنافسة"] || "");
  const scored = L.map(r => { const pn = toks(r.project), sc = toks(String(r.scope || "").slice(0, 2000)); let s = 0;
    if (r.type === type) s += 4; if (sector && (norm(r.sector).includes(sector) || sector.includes(norm(r.sector)))) s += 2;
    q.forEach(w => { if (pn.has(w)) s += qn.has(w) ? 2.5 : 1.5; else if (sc.has(w)) s += 0.6; });
    if ((r.boq || []).length) s += 0.5; if (String(r.scope || "").length > 1500) s += 0.5;
    return { r, s }; }).sort((a, b) => b.s - a.s);
  const out = [], seen = new Set(), add = r => { const k = norm(String(r.scope || "").slice(0, 240)), k2 = norm(r.project).replace(/\s*(ب|في\s+)?(منطقه|المنطقه|ال?مدينه)\s.*$/, "").replace(/\s*(ب|في\s+)[^\s]+$/, "").slice(0, 45); if (seen.has(k) || seen.has(k2) || out.length >= 3) return; seen.add(k); seen.add(k2); out.push(r); };
  (ids || []).forEach(id => { const r = L.find(x => String(x.id) === String(id)); if (r) add(r); });
  scored.forEach(x => { if (x.s > 2) add(x.r); });
  return out;
}
export function refText(r, main) {
  const nB = main ? 140 : 45, nS = main ? 7000 : 3200;
  const boq = (r.boq || []).slice(0, nB).map(b => "- " + [b.item || b.desc, b.unit, b.qty, String(b.spec || b.desc || "").slice(0, main ? 120 : 90)].filter(Boolean).join(" | ")).join("\n");
  return ["### كراسة مرجعية: " + r.project + " (قطاع " + r.sector + " · " + (TN[r.type] || r.type) + ")",
    "نطاق العمل:\n" + String(r.scope || "").slice(0, nS),
    (r.phases_tbl || r.phases_txt) ? "المراحل:\n" + String(r.phases_tbl || r.phases_txt).slice(0, 900) : "",
    boq ? "جدول الكميات (" + (r.boq || []).length + " بنداً، المعروض " + Math.min(nB, (r.boq || []).length) + "، بدون أسعار):\n" + boq : "",
    r.staff ? "الكادر البشري:\n" + String(r.staff).slice(0, 700) : "",
    r.special ? "شروط خاصة:\n" + String(r.special).slice(0, 1100) : ""].filter(Boolean).join("\n\n");
}
const BOQ_PARTS = {
  con: [{ name: "الموقع العام والأعمال الخارجية", min: 10, max: 16, hint: "تسوية وحفر وردم، أسفلت وانترلوك وبردورات، أسوار وبوابات، مظلات، تشجير، شبكات خارجية، إنارة خارجية", kw: /الموقع العام|سور|بوابة|انترلوك|اسفلت|أسفلت|مظل|تشجير|بردور/ },
    { name: "الأعمال الإنشائية والخرسانية", min: 10, max: 16, hint: "حفر لزوم الأساسات، خرسانة عادية ومسلحة للأساسات والرقاب والأعمدة والكمرات والبلاطات، عزل الأساسات، ردم، معالجة التربة", kw: /خرسان|انشائ|إنشائ|أساس|اساس|حديد|عزل|حفر/ },
    { name: "الأعمال المعمارية والتشطيبات", min: 12, max: 18, hint: "مباني بلوك، لياسة، دهانات، بلاط وسيراميك ورخام، أسقف مستعارة، أبواب ونوافذ، عزل الأسطح، واجهات، دورات المياه", kw: /معمار|بلوك|لياسة|دهان|بلاط|سيراميك|رخام|أبواب|ابواب|نوافذ|سقف|عزل/ },
    { name: "الأعمال الكهربائية والإنارة والتيار الخفيف", min: 10, max: 16, hint: "لوحات توزيع، كابلات، مخارج، إنارة داخلية وخارجية، تأريض، إنذار حريق، كاميرات، شبكات بيانات، مولد احتياطي", kw: /كهرب|إنارة|انارة|كابل|لوحة|لوحات|مخرج|مولد|كاميرا|شبك/ },
    { name: "الأعمال الميكانيكية (تكييف وسباكة وصرف وحريق)", min: 10, max: 16, hint: "تكييف وتهوية، تغذية مياه، أدوات صحية، صرف صحي، خزانات، مضخات، مكافحة حريق", kw: /ميكانيك|تكييف|سباك|صرف|مياه|مضخ|خزان|حريق|صحي/ },
    { name: "التجهيزات والمعدات التشغيلية الخاصة بطبيعة المشروع", min: 8, max: 16, hint: "معدات وخطوط الإنتاج أو التشغيل وغرف التبريد والتجهيزات والأثاث الخاصة بنشاط المشروع", kw: /تجهيز|معدات|خط|غرف|تبريد|أثاث|اثاث|ماكينة|آلة|الة/ }],
  sup: [{ name: "الأصناف والمعدات الرئيسية", min: 12, max: 25, kw: /./ }, { name: "الملحقات وقطع الغيار والتدريب والضمان", min: 6, max: 12, kw: /./ }],
  svc: [{ name: "الخدمات التشغيلية والكوادر والمخرجات الدورية", min: 12, max: 22, kw: /./ }, { name: "المستلزمات والتقارير والتدريب", min: 6, max: 12, kw: /./ }],
  cns: [{ name: "المخرجات والدراسات والتقارير والورش", min: 12, max: 25, kw: /./ }],
  dir: [{ name: "المخرجات المطلوبة", min: 8, max: 18, kw: /./ }]
};
const UNITMAP = { "م2": "متر مربع", "م²": "متر مربع", "م3": "متر مكعب", "م³": "متر مكعب", "م.ط": "متر طولي", "مط": "متر طولي", "م ط": "متر طولي" };
export default async (req) => {
  if (!AUTH.canUse(req.headers)) return new Response(AUTH.DENY.body, { status: 403, headers: AUTH.DENY.headers });
  let d; try { d = await req.json(); } catch (e) { return; }
  const id = String(d.id || ""); if (!/^[A-Za-z0-9]{16,40}$/.test(id)) return;
  const S = store();
  try { await S.setJSON(id, { state: "running", at: Date.now() }); } catch (e) {}
  if (d.mode === "kb") { /* سؤال قاعدة المعرفة — للمسؤول ورابط المنصة كاملة */
    let body; try { body = AUTH.canEdit(req.headers) ? await KB.ask(d) : { error: "غير مصرح" }; } catch (e) { body = { error: "تعذّر الاتصال بخدمة الذكاء الاصطناعي" }; }
    try { await S.setJSON(id, { state: "done", at: Date.now(), status: 200, body }); } catch (e) {} return; }
  let used = null;
  if (d.mode === "tdr" && !d.refs) {
    try { const L = await lib(); if (L.length) { const R = pick(L, d.brief || {}, Array.isArray(d.refIds) ? d.refIds.slice(0, 3) : []); if (R.length) { d.refs = R.map((r, i) => refText(r, i === 0)).join("\n\n---\n\n"); used = R.map(r => ({ id: r.id, project: r.project, sector: r.sector, type: r.type })); } } } catch (e) {}
  }
  let res; try { res = await core.run(d); } catch (e) { res = { statusCode: 502, body: JSON.stringify({ error: "تعذّر تنفيذ الطلب: " + String(e && e.message || e).slice(0, 200) }) }; }
  let body = {}; try { body = JSON.parse(res.body || "{}"); } catch (e) { body = { error: "رد غير صالح" }; }
  if (used) body.refs_used = used;
  /* جدول كميات تفصيلي على أجزاء متوازية */
  if (d.mode === "tdr" && body && body.tdr && core.runBoqPart && process.env.OPENAI_API_KEY) {
    try {
      const tn = String((d.brief || {})["نوع_الكراسة"] || "").replace(/^كراسة\s*/, "").trim(), type = TYPE_BY_NAME[tn] || "con", parts = BOQ_PARTS[type] || BOQ_PARTS.con;
      const L = await lib(), R = used ? used.map(u => L.find(x => String(x.id) === String(u.id))).filter(Boolean) : [];
      const pool = []; R.forEach(r => (r.boq || []).forEach(b => pool.push(b)));
      const T0 = body.tdr, scopeTxt = [].concat(Array.isArray(T0.scope_intro) ? T0.scope_intro : [T0.scope_intro || ""]).concat((T0.scope || []).map(x => "## " + (x.h || "") + "\n" + (x.p || "") + "\n" + (x.items || []).map(i => "- " + i).join("\n"))).join("\n");
      const fmt = b => "- " + [b.item || b.desc, UNITMAP[String(b.unit || "").trim()] || b.unit, b.qty, String(b.spec || "").slice(0, 110)].filter(Boolean).join(" | ");
      const res = await Promise.all(parts.map(pt => { const ex = pool.filter(b => pt.kw.test([b.item, b.desc, b.spec].join(" "))).slice(0, 55).map(fmt).join("\n");
        return core.runBoqPart(d.brief || {}, pt, ex, process.env.OPENAI_API_KEY, scopeTxt).then(a => a.map(b => Object.assign({}, b, { desc: b.desc || pt.name }))).catch(() => []); }));
      const all = [].concat.apply([], res);
      if (all.length > (body.tdr.boq || []).length) body.tdr.boq = all;
    } catch (e) {}
  }
  try { await S.setJSON(id, { state: "done", at: Date.now(), status: res.statusCode || 200, body }); } catch (e) {}
};
