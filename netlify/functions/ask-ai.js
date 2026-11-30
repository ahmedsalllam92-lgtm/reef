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
  "مهمتك الآن تصميم تقرير شرائح جاهز بثيم المنصة بناءً على طلب المستخدم وبيانات المحفظة المرفقة. لا تكتب أرقاماً في الجداول؛ المنصة تحسبها.",
  "أعد JSON فقط بهذا الشكل:",
  '{"title":"عنوان قصير للتقرير","subtitle":"سطر يوضح النطاق","reply":"جملة للمستخدم تصف ما جهزته","slides":[{"title":"عنوان الشريحة","note":"جملة تحليلية واحدة مبنية على البيانات (اختيارية)","kpis":["count","value"],"columns":["name","sector","value","progress"],"codes":["FR-02","HN-05"],"sort":"value"}]}',
  "قواعد:",
  "- codes: أكواد مشاريع موجودة فعلاً في البيانات وتطابق معيار الشريحة بدقة (تحقق من حقل الحالة: متوقف / في إجراءات السحب / المرحلة / التصنيف...). لا تكرر المشروع داخل الشريحة.",
  "- من 1 إلى 8 شرائح بحسب الطلب (شريحة لكل تصنيف أو قطاع أو مجموعة يطلبها المستخدم). الغلاف وشريحة النظرة العامة تضيفهما المنصة تلقائياً فلا تضعهما.",
  "- kpis (2 إلى 4) من: count (العدد) · value (القيمة الحالية) · contract (القيمة التعاقدية الأصلية) · disbursed (المنصرف) · under_proc (تحت إجراءات الصرف) · spend (نسبة الصرف) · avg_progress (متوسط الإنجاز) · avg_dev (متوسط الحيود) · stopped (عدد المتوقفة) · overdue (المتجاوزة تاريخ النهاية) · avg_stop (متوسط مدة التوقف).",
  "- columns (4 إلى 8، أولها غالباً name) من: name (المشروع والكود) · sector · region · stage (المرحلة) · status (الحالة في الملف) · progress (الإنجاز الفعلي) · planned (المخطط) · dev (الحيود) · cat (التصنيف) · value · contract · disbursed · under_proc · contractor · start · end (تاريخ الانتهاء) · left (المتبقي/المتجاوز) · stop_date (متوقف منذ) · stop_days (مدة التوقف) · stop_reason · withdraw_reason · variations · new_items · last_note.",
  "- اختر الأعمدة المناسبة لموضوع كل شريحة (مثلاً المتوقفة: stop_date و stop_days و stop_reason؛ السحب: progress و disbursed و left و withdraw_reason؛ الطرح والترسية: status و end).",
  "- sort من: value · contract · progress · dev · stop_days · end · code.",
  "- العناوين والملاحظات بالعربية الفصحى المختصرة."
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
