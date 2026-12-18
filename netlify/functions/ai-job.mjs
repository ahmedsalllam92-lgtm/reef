import AUTH from "../lib/auth.cjs";
// netlify/functions/ai-job.mjs
// حالة طلب «الوكيل»: none (لم يبدأ) · running · done (مع النتيجة، وتُحذف بعد قراءتها)
import { getStore } from "@netlify/blobs";
const J = (code, obj) => new Response(JSON.stringify(obj), { status: code, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
export default async (req) => {
  if (!AUTH.canUse(req.headers)) return new Response(AUTH.DENY.body, { status: 403, headers: AUTH.DENY.headers });
  if (req.method !== "POST") return J(405, { error: "POST only" });
  let d; try { d = await req.json(); } catch (e) { return J(400, { error: "طلب غير صالح" }); }
  const id = String(d.id || ""); if (!/^[A-Za-z0-9]{16,40}$/.test(id)) return J(400, { error: "معرّف غير صالح" });
  try {
    const S = getStore({ name: "reef-ai", consistency: "strong" }), v = await S.get(id, { type: "json" });
    if (!v) return J(200, { ok: true, state: "none" });
    if (v.state !== "done") return J(200, { ok: true, state: "running", since: v.at });
    try { await S.delete(id); } catch (e) {}
    return J(200, Object.assign({ state: "done", status: v.status || 200 }, v.body || {}));
  } catch (e) { return J(200, { ok: false, state: "error", error: "تعذّر قراءة نتيجة الطلب: " + String(e && e.message || e).slice(0, 200) }); }
};
