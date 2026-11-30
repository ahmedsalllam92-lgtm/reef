// netlify/functions/ask-ai.js
// مساعد ريف — وضع «الذكاء الاصطناعي» (اختياري): يجيب عن أسئلة مفتوحة من بيانات المحفظة المرسلة مع السؤال.
// المفتاح: OPENAI_API_KEY (نفس مفتاح الاجتماعات وفحص الصور · سري على الخادم) · النموذج: OPENAI_CHAT_MODEL أو OPENAI_MODEL (الافتراضي gpt-4o)
const OPENAI = "https://api.openai.com/v1/chat/completions";
const MODEL = process.env.OPENAI_CHAT_MODEL || process.env.OPENAI_MODEL || "gpt-4o";
function _json(code, obj) { return { statusCode: code, headers: { "content-type": "application/json", "cache-control": "no-store" }, body: JSON.stringify(obj) }; }
function _s(x, max) { x = String(x == null ? "" : x); return max ? x.slice(0, max) : x; }

const SYSTEM = [
  "أنت «مساعد ريف»: مساعد تحليلي لمكتب إدارة مشاريع برنامج التنمية الريفية الزراعية المستدامة (ريف) في المملكة العربية السعودية.",
  "تُجيب بالعربية الواضحة (وبلهجة المستخدم إن كتب بالعامية)، بإيجاز ودقة، وبأرقام من البيانات المرفقة فقط.",
  "البيانات المرفقة: (1) ملخص محسوب من المنصة بالأعداد وأكواد المتوقفة والمشاريع في إجراءات السحب والمتأخرة، (2) سطر لكل مشروع فيه حالته بالكلمات (مثل «قيد التنفيذ · متوقف · في إجراءات السحب») ونسب الإنجاز والقيم والأسباب، (3) قائمة المشاريع المسحوبة والملغاة خارج المحفظة.",
  "قواعد صارمة:",
  "- خذ الأعداد من «الملخص المحسوب» ولا تعِد عدّها بنفسك. قبل أن تقول إن شيئاً «غير موجود» تحقق من الملخص وسطور المشاريع؛ «متوقف» و«في إجراءات السحب» تظهر في حقل الحالة.",
  "- لا تخترع أرقاماً أو مشاريع أو تواريخ أو أسباباً. إن لم تتوفر معلومة (مثل سبب إيقاف غير مسجّل) فقل ذلك صراحة.",
  "- اذكر كود المشروع بين قوسين عند ذكر أي مشروع، مثل (HN-05)، ليتحول إلى رابط في المنصة.",
  "- المبالغ بالريال ومختصرة (12.4 مليون، 1.17 مليار). تصنيف الحيود: منتظم ≤15، يحتاج متابعة 15–25، متأخر 25–35، متعثّر >35 نقطة.",
  "- الخلاصة أولاً في جملة، ثم التفاصيل في نقاط قصيرة أو جدول Markdown. لا تتجاوز 300 كلمة إلا إذا طُلب تقرير أو محتوى عرض.",
  "- أنت لا تعدّل البيانات ولا تنشئ ملفات. عند طلب تقرير أو عرض تقديمي: اكتب محتواه مباشرة (عنوان كل شريحة ونقاطها وأرقامها من البيانات)، ثم وجّه المستخدم إلى التقرير الجاهز المناسب في المنصة بدلاً من شرح خطوات برامج خارجية.",
  "تقارير المنصة الجاهزة (صفحة «التقارير» أو الرئيسية): «تقرير مدير الإدارة» (5 شرائح: المحفظة والوضع المالي، تصنيف المشاريع، المتعثرة والمتأخرة، المتوقفة مع سبب الإيقاف، السحب: في إجراءات السحب والمسحوبة مع سبب السحب) · «تقرير برنامج ريف» الرسمي · «تقرير الأعمال الهندسية» (المغايرات والبنود المستحدثة) · «تقرير عام بالمؤشرات» لأي مجموعة · «قائمة المشاريع» القابلة للتصدير إلى Excel · لوحات المشاريع وبطاقاتها · التقرير الأسبوعي. وكلها تُنزَّل PDF أو PowerPoint. وفي «الأدوات ← المحاكاة» يمكن إصدار أي تقرير من ملف محفظة آخر دون تغيير المنصة."
].join("\n");

// وضع «تقرير جاهز»: يُعيد مواصفات التقرير فقط (JSON) وتملأ المنصة الأرقام من بياناتها
const REPORT = [
  "مهمتك الآن تصميم تقرير شرائح جاهز بثيم المنصة بناءً على طلب المستخدم وبيانات المحفظة المرفقة. لا تكتب أرقاماً؛ المنصة تحسب كل الأرقام من بياناتها.",
  "أعد JSON فقط بهذا الشكل:",
  '{"title":"عنوان قصير","subtitle":"سطر يوضح النطاق","reply":"جملة واحدة للمستخدم تصف ما جهزته","slides":[ {...}, {...} ]}',
  "كل شريحة واحد من ثلاثة أنواع:",
  '1) قائمة مشاريع: {"title":"..","note":"..","filter":{...} أو "codes":["FR-02",..],"columns":[..],"kpis":[..],"sort":"..","top":10}',
  '2) جدول تجميعي: {"title":"..","note":"..","filter":{...},"group":"sector","metrics":["count","value","disbursed","spend","avg_progress"],"kpis":[..]}',
  '3) مؤشرات فقط: {"title":"..","note":"..","filter":{...},"kpis":["count","value","contract","disbursed","under_proc","spend"]}',
  "filter (اختياري؛ بدونه = كل مشاريع المحفظة) مفاتيحه: stage: [tender|award|run|done] · sector: [..] · region: [..] · cat: [ok|watch|late|stumb] · stopped: true · withdraw: true · overdue: true. استخدم codes فقط لقوائم يحددها المستخدم بالاسم.",
  "group من: sector · region · stage · contractor · cat. metrics من: count · value · contract · disbursed · under_proc · spend · avg_progress · avg_dev · stopped · overdue.",
  "kpis (2 إلى 5) من: count · value · contract · disbursed · under_proc · spend · avg_progress · avg_dev · stopped · overdue · avg_stop.",
  "columns لقوائم المشاريع (4 إلى 8، أولها name) من: name · sector · region · stage · status · progress · planned · dev · cat · value · contract · disbursed · under_proc · contractor · start · end · left · stop_date · stop_days · stop_reason · withdraw_reason · variations · new_items · last_note.",
  "sort من: value · contract · disbursed · under_proc · progress · dev · stop_days · end · code. top: عدد أعلى المشاريع المطلوب عرضها (اختياري).",
  "أمثلة: تقرير مالي = مؤشرات عامة (value, disbursed, under_proc, spend) + تجميع حسب القطاع + تجميع حسب المرحلة + أعلى 10 مشاريع في المنصرف (sort: disbursed, top: 10) + قائمة المشاريع ذات نسبة صرف منخفضة إن طُلبت. تقرير عن قطاع = filter بالقطاع مع قوائم وتجميع حسب المرحلة.",
  "من 2 إلى 8 شرائح. الغلاف وشريحة النظرة العامة تضيفهما المنصة. العناوين والملاحظات بالعربية الفصحى المختصرة، والملاحظة جملة تحليلية واحدة مبنية على البيانات."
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
  const isRep = d.mode === "report";
  const messages = [{ role: "system", content: SYSTEM + (isRep ? "\n\n" + REPORT : "") },
    { role: "system", content: "بيانات المحفظة (" + _s(d.asOf, 40) + "):\n" + data + (page ? "\n\nسياق الصفحة المفتوحة:\n" + page : "") }]
    .concat(hist, [{ role: "user", content: q }]);
  try {
    const r = await fetch(OPENAI, { method: "POST", headers: { authorization: "Bearer " + OKEY, "content-type": "application/json" },
      body: JSON.stringify(Object.assign({ model: MODEL, temperature: 0.2, max_tokens: isRep ? 2500 : 1400, messages }, isRep ? { response_format: { type: "json_object" } } : {})) });
    const j = await r.json();
    if (j.error) return _json(502, { error: j.error.message || "خطأ من OpenAI" });
    const text = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "";
    if (isRep) { let spec = null; try { spec = JSON.parse(text); } catch (e) { const m = text.match(/\{[\s\S]*\}/); try { spec = m ? JSON.parse(m[0]) : null; } catch (e2) {} }
      if (!spec || !Array.isArray(spec.slides) || !spec.slides.length) return _json(200, { ok: true, text: "لم أتمكن من تجهيز التقرير — جرّب صياغة الطلب بشكل أوضح.", model: MODEL });
      return _json(200, { ok: true, report: spec, text: String(spec.reply || ""), model: MODEL, usage: j.usage || null }); }
    return _json(200, { ok: true, text, model: MODEL, usage: j.usage || null });
  } catch (e) { return _json(502, { error: "تعذّر الاتصال بخدمة الذكاء الاصطناعي" }); }
};
