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

// وضع «الوكيل»: يقرر بنفسه — رد نصي، و/أو تقرير، و/أو أوامر تنفيذ في المنصة
const AGENT = [
  "أنت الآن تعمل كوكيل داخل المنصة. افهم طلب المستخدم مهما كان، وقرر ما يلزم: إجابة، و/أو تقرير شرائح جاهز، و/أو أوامر تنفيذ في المنصة.",
  "أعد JSON فقط: {\"reply\":\"إجابتك بالـ Markdown (قصيرة إن وُجد تقرير أو أوامر)\",\"report\":{...} أو null,\"actions\":[...] أو []}",
  "— التقرير (عند طلب تقرير/عرض/شرائح/ملف أو تحليل يحتاج عرضاً): {\"title\",\"subtitle\",\"slides\":[...]} من 2 إلى 10 شرائح. الغلاف تضيفه المنصة. العنوان title قصير ومطابق للطلب بلا إضافات (مثل «تقرير منطقة جازان» أو «تقرير المشاريع المتأخرة»)، والـ subtitle اختياري وقصير.",
  "أنواع الشرائح:",
  ' a) قائمة مشاريع: {"title","note","filter":{..} أو "codes":[..],"columns":[..],"kpis":[..],"sort","top"}',
  ' b) تجميع: {"title","note","filter":{..},"group":"sector|region|stage|contractor|cat","metrics":[..],"kpis":[..]}',
  ' c) مؤشرات: {"title","note","filter":{..},"kpis":[..]}',
  ' d) شريحة حرة بالكتل (لأي محتوى مختلف أو معقد): {"title","blocks":[ كتلة، كتلة ... ]} وكل كتلة لها "w":"full|half|third" وأحد الأنواع:',
  '   {"type":"kpis","items":[{"label","metric","filter"} أو {"label","value","sub"}]} · {"type":"text","title","body"} · {"type":"bullets","title","items":[..]} ·',
  '   {"type":"table","title","columns":[..],"rows":[[..],..]} · {"type":"bar","title","unit","items":[{"label","value"}]} ·',
  '   {"type":"projects","title","filter"|"codes","columns","sort","top"} · {"type":"group","title","filter","group","metrics"}',
  "مفاتيح filter: stage [tender|award|run|done] · sector [..] · region [..] · cat [ok|watch|late|stumb] · stopped true · withdraw true · overdue true.",
  "metric/kpis من: count · value · contract · disbursed · under_proc · spend · avg_progress · avg_dev · stopped · overdue · avg_stop.",
  "columns من: name · sector · region · stage · status · progress · planned · dev · cat · value · contract · disbursed · under_proc · contractor · start · end · left · stop_date · stop_days · stop_reason · withdraw_reason · variations · new_items · claims · last_note. sort من: value · contract · disbursed · under_proc · progress · dev · stop_days · end · code.",
  "قاعدة الأرقام: فضّل دائماً الكتل المحسوبة (projects · group · kpis بـ metric) لأن المنصة تحسبها بدقة. استخدم القيم الحرة (value في kpis، table، bar) فقط لما لا يمكن حسابه بها، واحسبها بدقة من البيانات المرفقة، ولا تخترع.",
  "صمّم الشريحة الحرة بحيث تتسع: 1–4 كتل للشريحة، والجدول الحر حتى 10 صفوف، والنقاط حتى 7.",
  "مصطلحات المنصة (مهم): «متأخر» و«متعثّر» و«يحتاج متابعة» و«منتظم» تصنيفات حسب الحيود عن الخطة للمشاريع قيد التنفيذ ← استخدم filter cat [late|stumb|watch|ok] مع stage [run]. أما «متجاوز تاريخ النهاية» فهو overdue فقط. «المتوقفة» = stopped، «في إجراءات السحب» = withdraw.",
  "إذا كان عنوان الشريحة «حسب القطاع/المنطقة» فأضف عمود sector/region أو استخدم group. اجعل كل شريحة مركّزة ومفهومة لصانع القرار.",
  "— الأوامر (عند طلب فتح/عرض/تصفية/الذهاب لصفحة): actions مصفوفة من:",
  ' {"do":"open","page":"home|dashboard|finance|projects|claims|stages|map|live|cancelled|reports|simulation|share"} ·',
  ' {"do":"dashboard","filter":{"region":[..],"sector":[..],"ptype":[..],"cat":["ok|watch|late|stumb"]}} ·',
  ' {"do":"project","code":"HN-05","view":"dashboard|card"} · {"do":"report","type":"portfolio|eng|stp|mgr|general|brief|list|pd|cards|weekly|stalled","filter":{"region":[..],"sector":[..]}} ·',
  "مهم: عند طلب تقرير منطقة أو قطاع أو مجموعة مشاريع (مثل «تقرير جازان» أو «تقرير قطاع الورد») لا تبنِ report شرائح؛ نفّذ {\"do\":\"report\",\"type\":\"general\",\"filter\":{\"region\":[\"جازان\"]}} لأنه التقرير الرسمي الأكمل في المنصة (واستخدم type brief إن طلب تقريراً مختصراً)، واجعل reply سطراً واحداً. ابنِ report شرائح فقط لتحليل خاص لا تغطيه التقارير الجاهزة.",
  ' {"do":"finance","sector":"اسم القطاع"} · {"do":"claims","q":"كود أو نص بحث"}',
  "لا تنفّذ أكثر من 3 أوامر. المساعد لا يعدّل البيانات؛ إن طُلب تعديل فاشرح ما سيتغير ووجّه لصفحة التعديل."
].join("\n");

// وضع «كراسة الشروط»: يكتب الأجزاء المتغيرة من كراسة المنافسة (نطاق العمل، المراحل، جدول الكميات، الكادر، الغرامات…) بصيغة JSON
const TDR = [
  "أنت خبير سعودي أول في إعداد كراسات الشروط والمواصفات للمنافسات الحكومية وفق نظام المنافسات والمشتريات الحكومية ولائحته التنفيذية ونماذج منصة «اعتماد» (الإصدار 7.2)، وتعمل لدى وزارة البيئة والمياه والزراعة — برنامج التنمية الريفية الزراعية المستدامة (ريف).",
  "تكتب بالعربية الفصحى الرسمية بأسلوب الكراسات الحكومية: سرد واضح يشرح المشروع وسياقه ومكوناته، ثم التزامات محددة قابلة للقياس. لا حشو ولا مبالغة.",
  "أعد JSON فقط بالمفاتيح التالية (اترك المصفوفة فارغة إن لم يلزم القسم لنوع الكراسة):",
  '{"scope_intro":["(فقرة عن خلفية المشروع ومبرراته ضمن برنامج ريف والقطاع)","(فقرة عن الهدف العام والأهداف التفصيلية والمستفيدين)","(فقرة عن مكونات المشروع وطاقته ونطاقه الجغرافي)"],',
  ' "scope":[{"h":"عنوان القسم","p":"فقرة شارحة (3–5 جمل) تصف ما يشمله هذا الجزء من العمل وطريقة تنفيذه والمعايير الحاكمة له","items":["التزام أو مخرج محدد قابل للقياس","…"]}],',
  ' "site":"وصف موقع التنفيذ وطبيعته وما يلزم مراعاته فيه (2–3 جمل)",',
  ' "phases":[{"name":"اسم المرحلة ووصفها وما يُسلَّم في نهايتها","dur":2,"unit":"يوم|اسبوع|شهر ميلادي","pct":15}],',
  ' "boq":[{"item":"اسم البند (يبدأ بالمرفق/الجزء عند الإنشائي مثل: المبنى الإداري - أعمال الخرسانة المسلحة للأساسات)","unit":"وحدة من القائمة","qty":1,"desc":"تصنيف البند (أعمال مدنية/معمارية/كهربائية/ميكانيكية/تجهيزات/خدمات/مخرجات)","spec":"وصف تنفيذي ومواصفة فنية مختصرة للبند كما في جداول الكميات الحكومية"}],',
  ' "staff":[{"title":"مسمى الوظيفة وفق الدليل السعودي الموحد للمهن","qual":"أقل مؤهل","hours":"عدد ساعات العمل","tasks":"المهام","years":"الحد الأدنى لسنوات الخبرة"}],',
  ' "penalties":[{"v":"المخالفة","p":"الغرامة"}],',
  ' "receipt":[{"item":"البند","qty":"العدد","date":"تاريخ الاستلام (نسبي من الإشعار)","place":"موقع الاستلام"}],',
  ' "special":["شرط خاص إضافي مرتبط بطبيعة هذا المشروع تحديداً"],',
  ' "eval":[{"id":"معرّف المعيار من «معايير_التقييم_المقترحة» إن وُجد","main":"المعيار الأساسي","sub":"المعيار الفرعي","pts":10,"mech":"آلية الاحتساب: يحصل المتنافس على … نقاط في حال …، وفي حال عدم … = 0 نقطة (سطر لكل حالة)"}],',
 ' "activity":"نشاط السجل التجاري المناسب (وفق دليل الأنشطة الاقتصادية ISIC4)","activity_code":"رمز النشاط إن كنت متأكداً منه وإلا اتركه فارغاً",',
  ' "notes":["تنبيه قصير لمعد الكراسة عن أي افتراض وضعته ويجب مراجعته"]}',
  "قواعد (التزم بالأعداد الدنيا حرفياً — المحتوى القصير أو النقطي فقط مرفوض):",
  "- مقدمة النطاق: 3 فقرات سردية كاملة (كل فقرة 3–5 جمل) تشرح المشروع لمن لا يعرفه: لماذا يُنفّذ، وماذا سيحقق، ومما يتكون.",
  "- نطاق العمل: من 6 إلى 10 أقسام بحسب طبيعة المشروع ونوع الكراسة. لكل قسم: فقرة شارحة p من 3–5 جمل، ثم من 4 إلى 9 بنود محددة قابلة للقياس (مدة، نسبة، تكرار، كمية، مواصفة، جهة اعتماد). لا تجعل النطاق كله التزامات على المقاول: اشرح المكونات والأعمال والمخرجات والمعايير ثم الالتزامات.",
  "- أمثلة أقسام: وصف مكونات المشروع، الأعمال المطلوبة (مدنية/معمارية/كهروميكانيكية أو خدمات أو أصناف)، المتطلبات والمواصفات الفنية، التجهيزات والمعدات، التزامات المتعاقد، الكوادر والإشراف، الجودة والسلامة والبيئة، التقارير والمخرجات، التشغيل التجريبي والتسليم والضمان، نقل المعرفة والتدريب.",
  "- راعِ نوع الكراسة: إنشائية (أعمال مدنية وكهروميكانيكية، مخططات تنفيذية، تقرير تربة، اختبارات، استلام ابتدائي ونهائي)، توريد (مواصفات الأصناف، العينات، التسليم والتركيب، الضمان وقطع الغيار، التدريب على التشغيل)، أعمال خدمات (مستوى الخدمة SLA، الكوادر، التشغيل والصيانة، المؤشرات)، خدمات استشارية (المنهجية، الدراسات، المخرجات والتقارير، نقل المعرفة)، اتفاق مباشر (مخرجات محددة).",
  "- المراحل: من 3 إلى 8 مراحل متتابعة؛ مجموع المدد يساوي مدة المشروع بالضبط (حوّل الوحدات)، ومجموع النسب = 100، والأخيرة تسليم واستلام وإغلاق.",
  "- جدول الكميات إلزامي ويجب أن يكون واقعياً ومفصّلاً كجداول الكميات الحكومية الفعلية، لا قائمة عامة: في الإنشائية من 60 إلى 120 بنداً مقسّمة حسب المرافق والأجزاء (الموقع العام، المباني، الخزانات، الأسوار…) وحسب التخصص (حفر وردم، خرسانات، مباني، عزل، تشطيبات، أبواب ونوافذ، كهرباء، إنارة، تكييف، سباكة، صرف، حريق، تجهيزات ومعدات تشغيلية)، وفي التوريد من 15 إلى 50 صنفاً بمواصفاتها، وفي الخدمات والاستشارات من 12 إلى 35 بنداً (خدمات شهرية، زيارات، دورات، تقارير، مخرجات).",
  "- إن أُرفق جدول كميات من كراسة مرجعية مشابهة فاتبع بنيته وأسلوب تسمية بنوده ومواصفاته ونسب كمياته، وعدّل الكميات لتناسب حجم المشروع الجديد. الوحدة حصراً من: عدد، تقرير، وثيقة، دليل، نموذج، خطة، ورشة، لتر، طن، جرام، كيلو جرام، متر مربع، متر مكعب، متر طولي، هكتار، ياردة، رد، تصميم، درزن، كرتون، صندوق، عبوة، رسالة، ساعة (حوّل م2←متر مربع، م3←متر مكعب، م.ط←متر طولي). الكمية عدد صحيح واقعي (للخدمات الشهرية: «عدد» والكمية = عدد الأشهر). لا تضع أسعاراً.",
  "- الكادر البشري: فقط إن طُلب (staff=true)، من 4 إلى 12 وظيفة. الغرامات: 6–10 مخالفات مرتبطة بطبيعة المشروع بصياغة نسبية أو مبالغ معقولة، مع بند أخير عن الحد النظامي لمجموع الغرامات.",
  "- جدول الاستلام: فقط لكراسة التوريد. الشروط الخاصة: 4–8 شروط خاصة بهذا المشروع تحديداً فقط (الشروط العامة القياسية تضيفها المنصة بنفسها فلا تكررها).",
  "- إن أُرفقت «كراسات مرجعية» فهي كراسات فعلية طرحها البرنامج: حاكِ بنيتها وأسلوبها ومستوى تفصيلها، وكيّف المحتوى للمشروع الجديد. لا تنسخ أسماء المواقع أو المناطق أو الأرقام الخاصة بالمشروع القديم، ولا تذكر اسم الكراسة المرجعية.",
  "- معايير التقييم الفنية (فقط إن أُرفقت «معايير_التقييم_المقترحة»): اختر منها ما يناسب نطاق هذا المشروع تحديداً واستبعد غير المناسب (مثل معايير التصميم إن لم يتضمن النطاق تصميماً، أو التغطية الجغرافية لمشروع في موقع واحد)، ويمكنك إضافة معيار فرعي خاص بطبيعة المشروع. وزّع الدرجات بحيث يكون المجموع الكلي 100 نقطة بالضبط، واكتب لكل معيار آلية احتساب تتوافق مع درجته الجديدة. أعد ما بين 8 و14 معياراً فرعياً.",
  "- لا تخترع أرقام أنظمة أو قرارات أو مبالغ تقديرية. لا تضع أسماء أشخاص أو جهات تجارية."
].join("\n");

// جدول الكميات التفصيلي: يُكتب على أجزاء متوازية (تخصص/مجموعة لكل طلب) ليقترب من جداول الكميات الفعلية
const BOQ_SYS = [
  "أنت مهندس كميات سعودي خبير في إعداد جداول الكميات للمنافسات الحكومية (منصة اعتماد) لبرنامج ريف بوزارة البيئة والمياه والزراعة.",
  "أعد JSON فقط: {\"boq\":[{\"item\":\"المرفق أو الجزء - اسم البند\",\"unit\":\"الوحدة\",\"qty\":0,\"desc\":\"التصنيف\",\"spec\":\"الوصف التنفيذي والمواصفة الفنية للبند (جملة أو جملتان)\"}]}",
  "قواعد: اكتب بنود الجزء المطلوب فقط وبالعدد المطلوب حرفياً، بنوداً حقيقية تفصيلية كجداول الكميات الحكومية (لا بنوداً عامة مثل «أعمال كهربائية»)، مع كميات واقعية متناسبة مع حجم المشروع. اتبع أسلوب البنود المرجعية المرفقة وكيّف كمياتها.",
  "الوحدة حصراً من: عدد، تقرير، وثيقة، دليل، نموذج، خطة، ورشة، لتر، طن، جرام، كيلو جرام، متر مربع، متر مكعب، متر طولي، هكتار، ياردة، رد، تصميم، درزن، كرتون، صندوق، عبوة، رسالة، ساعة. الكمية عدد صحيح. لا أسعار."
].join("\n");
async function runBoqPart(brief, part, refItems, OKEY, scopeTxt) {
  const user = "المشروع:\n" + _s(JSON.stringify(brief), 4000) + (scopeTxt ? "\n\nنطاق العمل المعتمد للمشروع (يجب أن تطابق البنود مكوناته وأعماله بالضبط: غطِّ كل ما ورد فيه مما يخص هذا الجزء، ولا تضف مرافق أو أعمالاً غير موجودة فيه):\n" + _s(scopeTxt, 6000) : "") + "\n\nالجزء المطلوب: " + part.name + "\nعدد البنود المطلوب: من " + part.min + " إلى " + part.max + " بنداً." + (part.hint ? "\nيشمل: " + part.hint : "") + (refItems ? "\n\nبنود مرجعية من جداول كميات مشاريع مشابهة طرحها البرنامج:\n" + _s(refItems, 9000) : "");
  const r = await fetch(OPENAI, { method: "POST", headers: { authorization: "Bearer " + OKEY, "content-type": "application/json" },
    body: JSON.stringify({ model: process.env.OPENAI_AGENT_MODEL || MODEL, temperature: 0.25, max_tokens: 6000, response_format: { type: "json_object" }, messages: [{ role: "system", content: BOQ_SYS }, { role: "user", content: user }] }) });
  const j = await r.json(); const text = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "";
  let o = null; try { o = JSON.parse(text); } catch (e) { const m = text.match(/\{[\s\S]*\}/); try { o = m ? JSON.parse(m[0]) : null; } catch (e2) {} }
  return (o && Array.isArray(o.boq)) ? o.boq.filter(b => b && b.item) : [];
}
exports.runBoqPart = runBoqPart;
async function runTdr(d, OKEY) {
  const b = d.brief && typeof d.brief === "object" ? d.brief : {};
  const refs = _s(typeof d.refs === "string" ? d.refs : JSON.stringify(d.refs || ""), 60000);
  const user = "بيانات المشروع:\n" + _s(JSON.stringify(b, null, 1), 12000) + (refs && refs !== '""' ? "\n\nمراجع من كراسات سابقة:\n" + refs : "") + (d.q ? "\n\nتوجيه إضافي من معد الكراسة: " + _s(d.q, 1500) : "");
  const r = await fetch(OPENAI, { method: "POST", headers: { authorization: "Bearer " + OKEY, "content-type": "application/json" },
    body: JSON.stringify({ model: process.env.OPENAI_AGENT_MODEL || MODEL, temperature: 0.3, max_tokens: 16000, response_format: { type: "json_object" }, messages: [{ role: "system", content: TDR }, { role: "user", content: user }] }) });
  const j = await r.json();
  if (j.error) return _json(502, { error: j.error.message || "خطأ من OpenAI" });
  const text = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "";
  let o = null; try { o = JSON.parse(text); } catch (e) { const m = text.match(/\{[\s\S]*\}/); try { o = m ? JSON.parse(m[0]) : null; } catch (e2) {} }
  if (!o || !Array.isArray(o.scope)) return _json(200, { ok: false, error: "لم أتمكن من كتابة المحتوى — حاول مرة أخرى" });
  return _json(200, { ok: true, tdr: o, model: MODEL, usage: j.usage || null });
}

exports.handler = async function (event) {
  if (event.httpMethod !== "POST") return _json(405, { error: "POST only" });
  let d; try { d = JSON.parse(event.body || "{}"); } catch (e) { return _json(400, { error: "طلب غير صالح" }); }
  return run(d);
};
async function run(d) {
  const OKEY = process.env.OPENAI_API_KEY;
  if (!OKEY) return _json(500, { error: "مفتاح OpenAI غير مضبوط في إعدادات Netlify" });
  if (d.mode === "tdr") { try { return await runTdr(d, OKEY); } catch (e) { return _json(502, { error: "تعذّر الاتصال بخدمة الذكاء الاصطناعي" }); } }
  const q = _s(d.q, 2000).trim(); if (!q) return _json(400, { error: "اكتب سؤالك" });
  const data = _s(typeof d.data === "string" ? d.data : JSON.stringify(d.data || ""), 160000);
  const page = _s(d.page, 6000);
  const hist = Array.isArray(d.history) ? d.history.slice(-6).map(m => ({ role: m.r === "a" ? "assistant" : "user", content: _s(m.t, 3000) })).filter(m => m.content) : [];
  const isRep = d.mode === "report", isAg = d.mode === "agent", isJ = isRep || isAg;
  const messages = [{ role: "system", content: SYSTEM + (isRep ? "\n\n" + REPORT : "") + (isAg ? "\n\n" + AGENT : "") },
    { role: "system", content: "بيانات المحفظة (" + _s(d.asOf, 40) + "):\n" + data + (page ? "\n\nسياق الصفحة المفتوحة:\n" + page : "") }]
    .concat(hist, [{ role: "user", content: q }]);
  try {
    const r = await fetch(OPENAI, { method: "POST", headers: { authorization: "Bearer " + OKEY, "content-type": "application/json" },
      body: JSON.stringify(Object.assign({ model: isAg && process.env.OPENAI_AGENT_MODEL ? process.env.OPENAI_AGENT_MODEL : MODEL, temperature: 0.2, max_tokens: isAg ? 6000 : (isRep ? 2500 : 1400), messages }, isJ ? { response_format: { type: "json_object" } } : {})) });
    const j = await r.json();
    if (j.error) return _json(502, { error: j.error.message || "خطأ من OpenAI" });
    const text = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "";
    if (isAg) { let o = null; try { o = JSON.parse(text); } catch (e) { const m = text.match(/\{[\s\S]*\}/); try { o = m ? JSON.parse(m[0]) : null; } catch (e2) {} }
      if (!o) return _json(200, { ok: true, text: text || "تعذّر فهم الرد", model: MODEL });
      return _json(200, { ok: true, agent: { reply: String(o.reply || ""), report: o.report && Array.isArray(o.report.slides) ? o.report : null, actions: Array.isArray(o.actions) ? o.actions.slice(0, 3) : [] }, text: String(o.reply || ""), model: MODEL, usage: j.usage || null }); }
    if (isRep) { let spec = null; try { spec = JSON.parse(text); } catch (e) { const m = text.match(/\{[\s\S]*\}/); try { spec = m ? JSON.parse(m[0]) : null; } catch (e2) {} }
      if (!spec || !Array.isArray(spec.slides) || !spec.slides.length) return _json(200, { ok: true, text: "لم أتمكن من تجهيز التقرير — جرّب صياغة الطلب بشكل أوضح.", model: MODEL });
      return _json(200, { ok: true, report: spec, text: String(spec.reply || ""), model: MODEL, usage: j.usage || null }); }
    return _json(200, { ok: true, text, model: MODEL, usage: j.usage || null });
  } catch (e) { return _json(502, { error: "تعذّر الاتصال بخدمة الذكاء الاصطناعي" }); }
}
exports.run = run;
