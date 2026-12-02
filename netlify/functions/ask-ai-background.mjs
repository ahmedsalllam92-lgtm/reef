// netlify/functions/ask-ai-background.mjs
// مساعد ريف — الطلبات الطويلة («الوكيل» و«كراسة الشروط»): دالة خلفية (صيغة v2) لا تُقيَّد بمهلة الدوال العادية.
// تسجّل «بدأت» فور التشغيل، ثم النتيجة، في Netlify Blobs (متجر reef-ai)، والصفحة تسحبها عبر ai-job.
// وضع الكراسة: يختار أقرب الكراسات السابقة من «المكتبة المرجعية» الخاصة (متجر reef-tdr) ويرسل مقتطفاتها للنموذج.
import { getStore } from "@netlify/blobs";
import zlib from "node:zlib";
import core from "./ask-ai.js";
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
export default async (req) => {
  let d; try { d = await req.json(); } catch (e) { return; }
  const id = String(d.id || ""); if (!/^[A-Za-z0-9]{16,40}$/.test(id)) return;
  const S = store();
  try { await S.setJSON(id, { state: "running", at: Date.now() }); } catch (e) {}
  let used = null;
  if (d.mode === "tdr" && !d.refs) {
    try { const L = await lib(); if (L.length) { const R = pick(L, d.brief || {}, Array.isArray(d.refIds) ? d.refIds.slice(0, 3) : []); if (R.length) { d.refs = R.map((r, i) => refText(r, i === 0)).join("\n\n---\n\n"); used = R.map(r => ({ id: r.id, project: r.project, sector: r.sector, type: r.type })); } } } catch (e) {}
  }
  let res; try { res = await core.run(d); } catch (e) { res = { statusCode: 502, body: JSON.stringify({ error: "تعذّر تنفيذ الطلب: " + String(e && e.message || e).slice(0, 200) }) }; }
  let body = {}; try { body = JSON.parse(res.body || "{}"); } catch (e) { body = { error: "رد غير صالح" }; }
  if (used) body.refs_used = used;
  try { await S.setJSON(id, { state: "done", at: Date.now(), status: res.statusCode || 200, body }); } catch (e) {}
};
