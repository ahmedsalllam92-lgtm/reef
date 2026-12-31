// netlify/functions/kb.mjs — واجهة «قاعدة المعرفة»: القراءة والبحث للمسؤول ورابط «المنصة كاملة» · الرفع والحذف للمسؤول فقط
import AUTH from "../lib/auth.cjs";
import * as KB from "../lib/kb.mjs";
const J = (code, obj) => new Response(JSON.stringify(obj), { status: code, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
export default async (req) => {
  if (!AUTH.canEdit(req.headers)) return new Response(AUTH.DENY.body, { status: 403, headers: AUTH.DENY.headers });
  if (req.method !== "POST") return J(405, { error: "POST only" });
  let d; try { d = await req.json(); } catch (e) { return J(400, { error: "طلب غير صالح" }); }
  const admin = AUTH.isAdmin("", req.headers);
  try {
    if (d.action === "list") { const I = await KB.index(); return J(200, { ok: true, docs: Object.values(I.d), catalog: KB.CATALOG, groups: KB.GROUPS, admin }); }
    if (d.action === "search") { const q = String(d.q || "").slice(0, 600); if (q.trim().length < 2) return J(400, { error: "اكتب كلمة البحث" }); const r = await KB.search(q, { ids: Array.isArray(d.ids) ? d.ids.map(String).slice(0, 60) : [], n: 12 }); return J(200, { ok: true, hits: r.hits }); }
    if (d.action === "read") return J(200, await KB.read(String(d.id || ""), d.i));
    if (d.action === "ask") return J(200, await KB.ask(d));
    if (d.action === "questions") return J(200, { ok: true, q: await KB.questions() });
    if (d.action === "warm") return J(200, await KB.warm()); /* تجهيز البحث في الذاكرة عند فتح التبويب */
    if (!admin) return J(403, { error: "الرفع والحذف للمسؤول فقط" });
    if (d.action === "put") { const r = await KB.put(d); return J(r.error ? 400 : 200, r); }
    if (d.action === "del") return J(200, await KB.del(String(d.id || "")));
    return J(400, { error: "إجراء غير معروف" });
  } catch (e) { console.error("kb", e); return J(502, { error: "تعذّر تنفيذ الطلب — حاول مرة أخرى" }); }
};
