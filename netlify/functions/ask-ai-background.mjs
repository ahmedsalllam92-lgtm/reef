// netlify/functions/ask-ai-background.mjs
// مساعد ريف — وضع «الوكيل» للطلبات الطويلة: دالة خلفية (صيغة v2) لا تُقيَّد بمهلة الدوال العادية.
// تسجّل «بدأت» فور التشغيل، ثم النتيجة، في Netlify Blobs (متجر reef-ai)، والصفحة تسحبها عبر ai-job.
import { getStore } from "@netlify/blobs";
import core from "./ask-ai.js";
const store = () => getStore({ name: "reef-ai", consistency: "strong" });
export default async (req) => {
  let d; try { d = await req.json(); } catch (e) { return; }
  const id = String(d.id || ""); if (!/^[A-Za-z0-9]{16,40}$/.test(id)) return;
  const S = store();
  try { await S.setJSON(id, { state: "running", at: Date.now() }); } catch (e) {}
  let res; try { res = await core.run(d); } catch (e) { res = { statusCode: 502, body: JSON.stringify({ error: "تعذّر تنفيذ الطلب: " + String(e && e.message || e).slice(0, 200) }) }; }
  let body = {}; try { body = JSON.parse(res.body || "{}"); } catch (e) { body = { error: "رد غير صالح" }; }
  try { await S.setJSON(id, { state: "done", at: Date.now(), status: res.statusCode || 200, body }); } catch (e) {}
};
