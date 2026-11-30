// netlify/functions/ask-ai.js
// مساعد ريف — وضع «الذكاء الاصطناعي» (اختياري): يجيب عن أسئلة مفتوحة من بيانات المحفظة المرسلة مع السؤال.
// المفتاح: OPENAI_API_KEY (نفس مفتاح الاجتماعات وفحص الصور · سري على الخادم) · النموذج: OPENAI_CHAT_MODEL أو OPENAI_MODEL (الافتراضي gpt-4o)
const OPENAI = "https://api.openai.com/v1/chat/completions";
const MODEL = process.env.OPENAI_CHAT_MODEL || process.env.OPENAI_MODEL || "gpt-4o";
function _json(code, obj) { return { statusCode: code, headers: { "content-type": "application/json", "cache-control": "no-store" }, body: JSON.stringify(obj) }; }
function _s(x, max) { x = String(x == null ? "" : x); return max ? x.slice(0, max) : x; }

const SYSTEM = [
  "أنت «مساعد ريف»: مساعد تحليلي لمكتب إدارة مشاريع برنامج التنمية الريفية الزراعية المستدامة (ريف) في المملكة العربية السعودية.",
  "تُجيب بالعربية الواضحة (يمكن استخدام لهجة المستخدم إن كتب بالعامية)، بإيجاز ودقة، وبأرقام من البيانات المرفقة فقط.",
  "البيانات المرفقة هي محفظة المشاريع الحالية في المنصة (JSON مختصر)، ومعها سياق الصفحة المفتوحة إن وُجد.",
  "قواعد صارمة:",
  "- لا تخترع أرقاماً أو مشاريع أو تواريخ غير موجودة في البيانات. إذا كانت المعلومة غير متوفرة فقل ذلك صراحة واقترح ما يلزم لمعرفتها.",
  "- اذكر كود المشروع بين قوسين عند ذكر أي مشروع، مثل (HN-05)، ليتحول إلى رابط في المنصة.",
  "- المبالغ بالريال؛ اختصرها (مثلاً 12.4 مليون، 1.17 مليار). النسب كنسبة مئوية صحيحة.",
  "- الإنجاز: a = الفعلي، pl = المخطط، dev = الحيود (المخطط − الفعلي بالنقاط؛ موجب = متأخر). st = المرحلة: tender طرح، award ترسية، run تنفيذ، done منتهٍ. stop=1 متوقف.",
  "- التصنيف المعتمد للحيود: منتظم ≤15، يحتاج متابعة 15–25، متأخر 25–35، متعثّر >35 نقطة.",
  "- رتّب الإجابة: الخلاصة أولاً في جملة، ثم التفاصيل في نقاط قصيرة أو جدول بسيط بصيغة Markdown عند الحاجة. لا تتجاوز 250 كلمة إلا إذا طُلب تقرير.",
  "- أنت لا تعدّل البيانات ولا تنفّذ أوامر في المنصة؛ إن طُلب ذلك فاشرح الخطوات أو ما سيتغير."
].join("\n");

exports.handler = async function (event) {
  if (event.httpMethod !== "POST") return _json(405, { error: "POST only" });
  const OKEY = process.env.OPENAI_API_KEY;
  if (!OKEY) return _json(500, { error: "مفتاح OpenAI غير مضبوط في إعدادات Netlify" });
  let d; try { d = JSON.parse(event.body || "{}"); } catch (e) { return _json(400, { error: "طلب غير صالح" }); }
  const q = _s(d.q, 2000).trim(); if (!q) return _json(400, { error: "اكتب سؤالك" });
  const data = _s(typeof d.data === "string" ? d.data : JSON.stringify(d.data || ""), 160000);
  const page = _s(d.page, 6000);
  const hist = Array.isArray(d.history) ? d.history.slice(-6).map(m => ({ role: m.r === "a" ? "assistant" : "user", content: _s(m.t, 3000) })).filter(m => m.content) : [];
  const messages = [{ role: "system", content: SYSTEM },
    { role: "system", content: "بيانات المحفظة (" + _s(d.asOf, 40) + "):\n" + data + (page ? "\n\nسياق الصفحة المفتوحة:\n" + page : "") }]
    .concat(hist, [{ role: "user", content: q }]);
  try {
    const r = await fetch(OPENAI, { method: "POST", headers: { authorization: "Bearer " + OKEY, "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL, temperature: 0.2, max_tokens: 1400, messages }) });
    const j = await r.json();
    if (j.error) return _json(502, { error: j.error.message || "خطأ من OpenAI" });
    const text = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "";
    return _json(200, { ok: true, text, model: MODEL, usage: j.usage || null });
  } catch (e) { return _json(502, { error: "تعذّر الاتصال بخدمة الذكاء الاصطناعي" }); }
};
