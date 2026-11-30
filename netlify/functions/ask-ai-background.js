// netlify/functions/ask-ai-background.js
// مساعد ريف — وضع «الوكيل» للطلبات الطويلة (تقارير معقدة): دالة خلفية لا تُقيَّد بمهلة الدوال العادية.
// تستقبل الطلب ومعرّفاً عشوائياً، وتحفظ النتيجة في Netlify Blobs (متجر reef-ai)، والصفحة تسحبها عبر ask-ai بوضع poll.
const { run, _aiStore } = require("./ask-ai.js");
exports.handler = async function (event) {
  let d; try { d = JSON.parse(event.body || "{}"); } catch (e) { return; }
  const id = String(d.id || ""); if (!/^[A-Za-z0-9]{16,40}$/.test(id)) return;
  let res; try { res = await run(d); } catch (e) { res = { statusCode: 502, body: JSON.stringify({ error: "تعذّر تنفيذ الطلب" }) }; }
  let body = {}; try { body = JSON.parse(res.body || "{}"); } catch (e) {}
  try { await _aiStore(event).setJSON(id, { at: Date.now(), status: res.statusCode || 200, body }); } catch (e) {}
};
