// netlify/lib/kb.mjs — «قاعدة المعرفة»: فهرس الأكواد السعودية، التخزين الخاص، البحث، والإجابة الموثقة بالنص
// النصوص لا تُحفظ في المستودع العام: كل كود يُرفع من المنصة إلى متجر خاص (reef-kb)
// المفاتيح: idx (الفهرس) · d_<id> (المقاطع) · x_<id> (كشّاف الكلمات الجاهز، يُبنى مرة واحدة عند الرفع) · qs (الأسئلة الجاهزة)
// البحث كله محلي في المحتوى المحفوظ: لا اتصال بأي خدمة ذكاء اصطناعي ولا أي رصيد
import zlib from "node:zlib";
import { getStore } from "@netlify/blobs";
const store = () => globalThis.__REEF_KB_STORE || getStore({ name: "reef-kb", consistency: "strong" });
const SHC = "https://shc.rga.gov.sa/", SBC = "https://sbc.gov.sa/";
const C = (id, code, t, g, k, src) => ({ id, code, t, g, k, src: src || (id.startsWith("shc") ? SHC : SBC) });
export const CATALOG = [
  C("sbc201", "SBC 201", "كود البناء السعودي العام (المتطلبات المعمارية)", "bld", "ارتفاعات ومساحات المباني، الإشغال، المخارج والسلالم، الوصول الشامل، التشطيبات الداخلية، العزل"),
  C("sbc301", "SBC 301", "كود الأحمال", "str", "الأحمال الميتة والحية والرياح والزلازل وتراكيب الأحمال"),
  C("sbc302", "SBC 302", "كود التشييد (متطلبات التنفيذ)", "str", "الاختبارات والتفتيش أثناء التنفيذ"),
  C("sbc303", "SBC 303", "كود التربة والأساسات", "str", "دراسة التربة، القواعد، الأساسات العميقة، الحوائط الساندة، الردم"),
  C("sbc304", "SBC 304", "كود المنشآت الخرسانية", "str", "الأعمدة والكمرات والبلاطات والنحافة والتسليح والغطاء الخرساني ومقاومة الخرسانة والصب والمعالجة"),
  C("sbc305", "SBC 305", "كود المنشآت من الطوب (البناء بالوحدات)", "str", "حوائط البلوك والطوب والمونة والتسليح"),
  C("sbc306", "SBC 306", "كود المنشآت الفولاذية", "str", "الأعمدة والكمرات المعدنية واللحام والبراغي والهناجر"),
  C("sbc401", "SBC 401", "الكود الكهربائي", "mep", "التمديدات واللوحات والتأريض والحماية والإنارة"),
  C("sbc501", "SBC 501", "الكود الميكانيكي", "mep", "التكييف والتهوية ومجاري الهواء والعوادم"),
  C("sbc601", "SBC 601", "كود ترشيد الطاقة للمباني (عدا السكنية المنخفضة)", "fin", "العزل الحراري وكفاءة الغلاف والتكييف والإنارة"),
  C("sbc602", "SBC 602", "كود ترشيد الطاقة للمباني السكنية المنخفضة", "fin", "العزل الحراري للمباني السكنية"),
  C("sbc701", "SBC 701", "الكود الصحي", "mep", "التغذية بالمياه والصرف والأدوات الصحية والتهوية"),
  C("sbc702", "SBC 702", "كود الصرف الصحي الخاص", "mep", "خزانات التحليل وحقول الامتصاص والبيارات"),
  C("sbc801", "SBC 801", "كود الحماية من الحريق", "fire", "الإنذار والإطفاء والرشاشات وطرق سيارات الإطفاء والمستودعات"),
  C("sbc901", "SBC 901", "كود المباني القائمة", "bld", "الترميم والإضافة وتغيير الاستخدام"),
  C("sbc1001", "SBC 1001", "كود المباني الخضراء", "fin", "الاستدامة وترشيد المياه وري المسطحات والمواد"),
  C("sbc1101", "SBC 1101", "كود المباني السكنية — المجلد الأول", "bld", "الفلل والمباني السكنية المنخفضة: التخطيط والأساسات والجدران والأسقف والتشطيب"),
  C("sbc1102", "SBC 1102", "كود المباني السكنية — المجلد الثاني", "bld", "الميكانيكا والسباكة والكهرباء للمباني السكنية"),
  C("sbc1201", "SBC 1201", "كود الغاز", "mep", "تمديدات وأجهزة الغاز"),
  C("sbcreg", "اللائحة", "اللائحة التنفيذية لنظام تطبيق كود البناء السعودي", "bld", "نطاق تطبيق الكود ومراحله والتصنيف والمسؤوليات والمخالفات", "https://momah.gov.sa/"),
  C("shc201", "SHC 201", "عملية التخطيط", "road", "تخطيط الطرق والشبكات وحرم الطريق والسعة"),
  C("shc202", "SHC 202", "الأعمال المساحية ورسم الخرائط", "road", "الرفع المساحي ونقاط التحكم والدقة"),
  C("shc301", "SHC 301", "التصميم الهندسي للطرق", "road", "السرعة التصميمية ومسافات الرؤية والميول والمنحنيات وعرض الحارات والأكتاف والتقاطعات"),
  C("shc302", "SHC 302", "الهيدرولوجيا والتصميم الهيدروليكي", "road", "تصريف السيول والعبّارات والقنوات والجسور المائية"),
  C("shc303", "SHC 303", "مناطق الاستراحة", "road", "مواقع ومساحات ومرافق الاستراحات"),
  C("shc304", "SHC 304", "تصميم أنظمة السلامة الخاملة", "road", "الحواجز المعدنية والخرسانية والمنطقة الخالية"),
  C("shc305", "SHC 305", "تصميم منطقة أعمال الطرق", "road", "التحويلات المرورية أثناء التنفيذ"),
  C("shc306", "SHC 306", "المنافع العامة وإنارة الطرق", "road", "تمديد الخدمات أسفل الطريق ومستويات الإنارة"),
  C("shc307", "SHC 307", "زراعة المسطحات الخضراء والإعلانات الخارجية", "agr", "تشجير الطرق واختيار النباتات وشبكات الري ومسافات الزراعة"),
  C("shc308", "SHC 308", "تصميم الرصف", "road", "سماكات طبقات الأسفلت والأساس والرصف الصلب"),
  C("shc309", "SHC 309", "مواصفات المواد والاختبارات القياسية", "road", "اختبارات التربة والركام والبيتومين والخرسانة"),
  C("shc310", "SHC 310", "تصميم الجسور والأنفاق", "road", "أحمال وتصميم الجسور والأنفاق"),
  C("shc401", "SHC 401", "إنشاء الطرق", "road", "الأعمال الترابية وطبقات الأساس والأسفلت والخرسانة ومواصفات التنفيذ"),
  C("shc402", "SHC 402", "إنشاء الجسور والأنفاق", "road", "الخوازيق والخرسانة وحديد التسليح والشدات وسبق الإجهاد"),
  C("shc403", "SHC 403", "إنشاء مرافق الطرق", "road", "العبّارات والأرصفة والحواجز والإنارة والعلامات"),
  C("shc501", "SHC 501", "نظم إدارة صيانة الرصف", "road", "تقييم حالة الرصف ومعالجة العيوب"),
  C("shc502", "SHC 502", "نظم صيانة الجسور والأنفاق", "road", "فحص الجسور والأنفاق وصيانتها"),
  C("shc503", "SHC 503", "نظم صيانة مرافق الطرق", "road", "صيانة التصريف والإشارات والإنارة والمسطحات"),
  C("shc601", "SHC 601", "هندسة المرور", "road", "الدراسات المرورية والسعة ومستوى الخدمة"),
  C("shc602", "SHC 602", "الدليل الموحد لأجهزة التحكم المروري", "road", "اللوحات والعلامات والإشارات الضوئية"),
  C("shc603", "SHC 603", "سلامة الطرق", "road", "تدقيق السلامة والنقاط الخطرة"),
  C("shc701", "SHC 701", "الجوانب البيئية للطرق", "agr", "الأثر البيئي والضوضاء وحماية الغطاء النباتي"),
  C("shc801", "SHC 801", "متطلبات المركبات ذاتية القيادة", "road", "تجهيز الطرق للمركبات ذاتية القيادة"),
  C("chimney", "دليل بلدي", "دليل المداخن للأنشطة التجارية", "mep", "اشتراطات مداخن المطاعم والمطابخ", "https://momah.gov.sa/"),
  /* مواصفات وأدلة واشتراطات منشورة رسمياً */
  C("mgrs", "مواصفات عامة", "المواصفات العامة لإنشاء الطرق ومنشآتها", "road", "الأعمال الترابية والأساس والأسفلت والخرسانة والتسليح والخوازيق والعزل والأرصفة والبردورات والدهانات والإنارة والتصريف", "https://momah.gov.sa/ar/regulations"),
  C("mutil", "مواصفات عامة", "المواصفات العامة للأعمال المدنية في مشاريع تمديد المرافق", "road", "الحفر والردم وخرسانة الخنادق وإعادة السفلتة والتبليط", "https://momah.gov.sa/ar/regulations"),
  C("minfra", "دليل", "الدليل الشامل للأعمال المدنية للبنية التحتية", "road", "تراخيص الحفر والتنسيق والردم والسفلتة والسلامة في مواقع الحفر", "https://momah.gov.sa/ar/regulations"),
  C("mgeo", "دليل", "دليل التصميم الهندسي للطرق الحضرية", "road", "عروض المسارات والأرصفة والتقاطعات والميول داخل المدن", "https://momah.gov.sa/ar/regulations"),
  C("mbrg", "دليل", "دليل تصميم منشآت الطرق", "road", "تصميم الجسور والأنفاق والعبّارات والحوائط الساندة", "https://momah.gov.sa/ar/regulations"),
  C("mpave", "دليل", "دليل تقييم وصيانة طبقات رصف الطرق ومنشآتها", "road", "عيوب الرصف والجسور والأنفاق وطرق إصلاحها", "https://momah.gov.sa/ar/regulations"),
  C("mlight", "دليل", "دليل إنارة الشوارع والميادين", "mep", "أعمدة الإنارة ومستويات الإضاءة والتوزيع والصيانة", "https://momah.gov.sa/ar/regulations"),
  C("mbarr", "دليل", "دليل استخدام الحواجز المؤقتة في مناطق العمل", "fire", "حواجز الموقع والسلامة أثناء الحفر", "https://momah.gov.sa/ar/regulations"),
  C("mexc", "لائحة", "لائحة تراخيص الحفريات", "road", "تراخيص الحفر والغرامات والالتزامات", "https://momah.gov.sa/ar/regulations"),
  C("mresd", "اشتراطات", "اشتراطات إنشاء المباني السكنية", "bld", "الارتدادات ونسبة البناء ومساحات الغرف والارتفاعات والمواقف والسلالم والأسوار", "https://momah.gov.sa/ar/regulations"),
  C("mold", "دليل", "دليل تقييم ومعالجة المباني الآيلة للسقوط", "str", "شروخ الخرسانة وصدأ الحديد وتقييم المبنى والتدعيم", "https://momah.gov.sa/ar/regulations"),
  C("melev", "دليل", "دليل تصميم المصاعد والسلالم الكهربائية", "mep", "حفرة وبئر المصعد والسرعات والأبواب والاختبارات", "https://momah.gov.sa/ar/regulations"),
  C("mfenc", "دليل", "دليل تسوير الأراضي الفضاء", "bld", "أسوار الأراضي وارتفاعاتها وموادها", "https://momah.gov.sa/ar/regulations"),
  C("mcem", "دليل", "الدليل الفني لإنشاء وترميم المقابر", "oth", "تخطيط وأسوار ومرافق المقابر", "https://momah.gov.sa/ar/regulations"),
  C("macce", "دليل", "الدليل المبسط لمعايير الوصول الشامل للمنشآت", "bld", "المنحدرات والأبواب والممرات ودورات المياه لذوي الإعاقة", "https://momah.gov.sa/ar/regulations"),
  C("mfact", "اشتراطات", "الاشتراطات البلدية للمصانع", "bld", "موقع المصنع والتهوية والسلامة والمتطلبات الفنية", "https://momah.gov.sa/ar/regulations"),
  C("mware", "اشتراطات", "اشتراطات المستودعات والمخازن", "bld", "تخطيط المستودعات والارتفاعات والتهوية والحريق ومستودعات التبريد", "https://momah.gov.sa/ar/regulations"),
  C("mnurs", "اشتراطات", "اشتراطات محلات بيع الشتلات ونباتات الزينة", "agr", "المشاتل وعرض النباتات والري", "https://momah.gov.sa/ar/regulations"),
  C("mslau", "اشتراطات", "الاشتراطات البلدية للمسالخ الأهلية", "agr", "تخطيط وتجهيز المسالخ والصرف والنظافة", "https://momah.gov.sa/ar/regulations"),
  C("mvet", "اشتراطات", "الاشتراطات البلدية للرعاية البيطرية", "agr", "العيادات البيطرية وإيواء الحيوانات", "https://momah.gov.sa/ar/regulations"),
  C("mwatr", "اشتراطات", "اشتراطات التخطيط المكاني لأنشطة خدمات المياه", "mep", "مواقع محطات وخزانات المياه", "https://momah.gov.sa/ar/regulations"),
  C("moil", "لائحة", "لائحة الاشتراطات الصحية لمعاصر زيت الزيتون والسمسم", "agr", "المبنى والتجهيزات والتخزين في المعاصر", "https://momah.gov.sa/ar/regulations"),
  C("mmill", "لائحة", "لائحة الاشتراطات الصحية لمطاحن الحبوب", "agr", "المبنى والتجهيزات والتخزين في المطاحن", "https://momah.gov.sa/ar/regulations"),
  C("mdate", "لائحة", "لائحة اشتراطات الأسواق المركزية وبيع التمور والعسل", "agr", "عرض وتخزين التمور وعسل النحل", "https://momah.gov.sa/ar/regulations"),
  C("mlabs", "اشتراطات", "اشتراطات مختبرات المواد العامة", "oth", "مختبرات فحص مواد البناء", "https://momah.gov.sa/ar/regulations"),
  C("minsp", "لائحة", "لائحة تعيين جهات التفتيش والمفتشين لأعمال كود البناء", "bld", "تأهيل المفتشين ومسؤولياتهم", "https://momah.gov.sa/ar/regulations"),
  C("mviol", "لائحة", "لائحة تصنيف مخالفات كود البناء السعودي", "bld", "المخالفات وتصنيفها وغراماتها", "https://momah.gov.sa/ar/regulations"),
  C("mlaw", "نظام", "نظام تطبيق كود البناء السعودي", "bld", "الالتزام بالكود والعقوبات والصلاحيات", "https://momah.gov.sa/ar/regulations"),
  C("msoil", "اشتراطات", "تعليمات إعداد تقارير دراسات التربة للمخططات", "str", "عدد الجسات وأعماقها وتقرير التربة", "https://momah.gov.sa/ar/regulations"),
  C("mevch", "اشتراطات", "الاشتراطات الفنية لشحن المركبات الكهربائية", "mep", "تركيب شواحن السيارات", "https://momah.gov.sa/ar/regulations"),
  C("mwast", "اشتراطات", "اشتراطات التخلص من نفايات البناء والهدم والترميم", "oth", "نقل وفرز مخلفات البناء", "https://momah.gov.sa/ar/regulations"),
  C("mshad", "دليل", "الدليل الفني لمظلات السيارات داخل حد الملكية", "bld", "أبعاد وارتفاعات المظلات", "https://momah.gov.sa/ar/regulations"),
  C("mlabr", "اشتراطات", "الشروط الصحية لمساكن العمال", "bld", "مساحات وتهوية ومرافق سكن العمال", "https://momah.gov.sa/ar/regulations"),
  C("mhous", "اشتراطات", "الشروط الصحية والفنية والسلامة للمساكن الجماعية للأفراد", "bld", "مساحة الفرد والمرافق والسلامة في السكن الجماعي", "https://momah.gov.sa/ar/regulations"),
  C("msola", "اشتراطات", "دليل اشتراطات ألواح الطاقة الشمسية بالمباني", "mep", "تركيب الألواح والمسافات والسلامة", "https://momah.gov.sa/ar/regulations"),
  C("msite", "دليل", "دليل تسوير مواقع الأعمال الإنشائية", "fire", "السور المؤقت وارتفاعه وتثبيته", "https://momah.gov.sa/ar/regulations"),
  C("mtraf", "دليل", "الدليل الإجرائي لدراسات التأثير المروري", "road", "متى تلزم الدراسة ومحتواها", "https://momah.gov.sa/ar/regulations"),
  C("mbatc", "اشتراطات", "متطلبات إقامة وحدة خلط الخرسانة داخل المشاريع", "str", "محطة الخلط داخل الموقع", "https://momah.gov.sa/ar/regulations"),
  C("mbalc", "دليل", "دليل المحددات التصميمية لتغطية الشرفات", "bld", "تغطية البلكونات", "https://momah.gov.sa/ar/regulations"),
  C("amill", "دليل", "دليل إرشادي لزراعة محصول الدخن البعلي في المملكة", "agr", "مواعيد ومسافات زراعة الدخن والري والتسميد", "https://openknowledge.fao.org/"),
  C("adiar", "دليل", "المفكرة الزراعية", "agr", "مواعيد الزراعة والحصاد والري والمكافحة لكل محصول", "https://www.mewa.gov.sa/")
];
export const GROUPS = { bld: "المباني والمعماري", str: "الخرسانة والإنشائي", fin: "العزل والاستدامة", mep: "الكهرباء والميكانيكا والصحي", fire: "الحريق والسلامة", road: "الطرق والجسور", agr: "الزراعة والبيئة", oth: "أدلة أخرى" };
const cat = id => CATALOG.find(c => c.id === id);
/* ---------- التخزين ---------- */
const okId = id => /^[a-z0-9]{3,24}$/.test(String(id || ""));
const L = (x, n) => String(x == null ? "" : x).replace(/[<>\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
export async function index() { const v = await store().get("idx", { type: "json" }); return v && v.d ? v : { v: 0, d: {} }; }
const pack = o => zlib.gzipSync(typeof o === "string" ? o : JSON.stringify(o)).toString("base64"), unpack = g => zlib.gunzipSync(Buffer.from(g, "base64")).toString("utf8");
export async function put(d) {
  const id = String(d.id || ""); if (!okId(id)) return { error: "معرّف غير صالح" };
  let ch; try { ch = JSON.parse(zlib.gunzipSync(Buffer.from(String(d.gz || ""), "base64"), { maxOutputLength: 4e7 }).toString("utf8")); } catch (e) { return { error: "ملف غير صالح" }; }
  if (!Array.isArray(ch) || !ch.length || ch.length > 9000) return { error: "لا توجد نصوص في الملف" };
  /* الأسئلة الجاهزة تشير إلى رقم المقطع، فلا يُحذف مقطع بعد الترقيم بل يُفرَّغ */
  ch = ch.map(c => [Math.max(1, parseInt(c[0], 10) || 1), L(c[1], 24), L(c[2], 120), String(c[3] || "").replace(/[<>\u0000-\u0009\u000b-\u001f]/g, " ").slice(0, 4000)]); if (!ch.some(c => c[3].trim().length > 20)) return { error: "لا توجد نصوص في الملف" };
  const k = cat(id), m = { id, code: k ? k.code : L(d.code, 30) || "دليل", t: k ? k.t : L(d.t, 140), g: k ? k.g : (GROUPS[d.g] ? d.g : "oth"), ed: L(d.ed, 160), url: /^https:\/\/[^\s"'<>]{4,900}$/.test(String(d.url || "")) ? String(d.url) : "", pages: Math.max(1, parseInt(d.pages, 10) || 1), n: ch.length, at: Date.now() };
  if (!m.t) return { error: "اكتب اسم الكود" };
  const qa = (Array.isArray(d.qa) ? d.qa : []).slice(0, 400).map(x => ({ q: L(x.q, 200), i: parseInt(x.i, 10) || 0, s: String(x.s || "").replace(/[<>]/g, " ").slice(0, 900), g: L(x.g, 40) })).filter(x => x.q && ch[x.i] && flat(ch[x.i][3]).includes(flat(x.s)) && flat(x.s).length > 8);
  await Promise.all([store().setJSON("d_" + id, { gz: pack(ch) }), store().setJSON("x_" + id, { v: XV, at: m.at, gz: pack(build(ch)) })]);
  const Q = await qsRaw(); Q[id] = { c: qa, a: titles(ch) }; m.q = qa.length + Q[id].a.length; await store().setJSON("qs", { gz: pack(Q) });
  const I = await index(); I.d[id] = m; I.v = Date.now(); await store().setJSON("idx", I); return { ok: true, doc: m };
}
export async function del(id) { if (!okId(id)) return { error: "معرّف غير صالح" }; const I = await index(); delete I.d[id]; I.v = Date.now(); await store().setJSON("idx", I); try { const Q = await qsRaw(); if (Q[id]) { delete Q[id]; await store().setJSON("qs", { gz: pack(Q) }); } await store().delete("d_" + id); await store().delete("x_" + id); } catch (e) {} return { ok: true }; }
/* ---------- الأسئلة الجاهزة ---------- */
async function qsRaw() { try { const v = await store().get("qs", { type: "json" }); return v && v.gz ? JSON.parse(unpack(v.gz)) : {}; } catch (e) { return {}; } }
const flat = s => norm(s).replace(/[^\u0621-\u064Aa-z0-9]+/g, "");
/* سؤال لكل بند له عنوان واضح — يعمل مع أي كود يُرفع لاحقاً دون أي إعداد */
const DULL = /^(عام|مقدمة|المقدمة|تمهيد|تعريفات|التعريفات|تعاريف|المراجع|مراجع|ملحق|نطاق|الفهرس|جدول|شكل|مثال|ملاحظة|general|scope|definitions?|references?|notation|introduction|commentary|reserved|table|figure|example|appendix)(?![\u0621-\u064Aa-z])/i;
export function titles(ch) { const seen = new Set(), out = []; ch.forEach((c, i) => { let t = c[2].replace(/[()]\s*$/, "").replace(/\s*\([^)]*[A-Za-z][^)]*\)?\s*$/, "").replace(/[A-Za-z][A-Za-z\s,&\-–/']*$/, m => /[\u0621-\u064A]/.test(c[2]) ? "" : m).replace(/^[\s\-–:.،)(]+|[\s\-–:.،()]+$/g, "").replace(/\s+/g, " "); const w = t.split(" ").length, k = flat(t);
    if (!c[1] || w < 2 || w > 11 || t.length < 9 || t.length > 85 || DULL.test(t) || /[\d=%\uFFFD؟?•_|"؛]/.test(t) || /(^|\s)(هو|هي|يجب|يتم|يكون|تكون|الذي|التي|أن|إذا|كما|لا|على|في|من|أو|بين|عن|إلى|مع|و)$/.test(t) || /^(يجب|يتم|لا|إذا|كما|أن|و|أو|في|من|على|هذا|هذه|التي|الذي|حيث|وفق|حسب|تكون|يكون|is|are|shall|the|and|or)\s/i.test(t) || seen.has(k) || c[3].length < 120) return;
    if (/[A-Za-z]/.test(t) && t === t.toUpperCase()) t = t[0] + t.slice(1).toLowerCase(); seen.add(k); out.push([i, t]); }); return out.slice(0, 700); }
export async function questions() { const [I, Q] = await Promise.all([index(), qsRaw()]), out = {}; for (const id of Object.keys(I.d)) { const x = Q[id]; if (x) out[id] = { c: x.c.map(y => [y.i, y.q, y.g]), a: x.a }; } return out; }
/* ---------- اللغة ---------- */
const STOP = new Set("من في علي الي مع عن هل ما ماهو ماهي هو هي كم ايه اي هذا هذه ذلك تلك التي الذي كل او ام ثم بين حتي عند بعد قبل يجب يتم يكون تكون ان انه قد كان كود الكود سعودي السعودي لازم المفروض عايز اعرف قولي مسموح يسمح المسموح به بها فيه فيها حسب طبقا وفقا the of and or to in for is are be shall a an by with as at on what how many much code saudi كام امتي متي ليه فين اللي عاوز ممكن ينفع بينها بينهم ده دي مطلوب المطلوب مطلوبه المطلوبه المسموحه المسموح مسموحه يلزم تلزم لكل".split(" "));
export const norm = s => String(s || "").normalize("NFKC").toLowerCase().replace(/[\u064B-\u0652\u0670\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/لا/g, "ال");
function stem(w) { if (/^[a-z]/.test(w)) { return w.length > 4 ? w.replace(/(ings?|ies|es|s|ed)$/, "") : w; } if (/^\d/.test(w)) return w;
  let x = w.replace(/^(وال|بال|كال|فال|لل|ال)/, ""); if (x.length < 3) x = w; if (x.length > 4) x = x.replace(/^[وبلف](?=.{4})/, ""); if (x.length > 4) x = x.replace(/(ات|ين|ون|يه|ها|هم)$/, ""); if (x.length > 3) x = x.replace(/[هي]$/, "");
  return ({ "اعمد": "عمود", "عواميد": "عمود", "عمدان": "عمود", "اعمده": "عمود", "كمر": "كمره", "جسر": "جسور", "طريق": "طرق", "ميول": "ميل", "حار": "حاره", "منحني": "منحن", "حواجز": "حاجز", "اعراض": "عرض", "سماك": "سمك", "سماكه": "سمك", "ارتفاع": "ارتفاع", "ارتفاعا": "ارتفاع", "اقص": "اقص", "ادن": "ادن" })[x] || x; }
export const toks = s => norm(s).split(/[^\u0621-\u064Aa-z0-9.]+/).map(w => w.replace(/^\.+|\.+$/g, "")).filter(w => w.length > 1 && !STOP.has(w)).map(stem).filter(w => w.length > 1);
/* مرادفات عربي ← إنجليزي وعامي ← فصيح */
const SYN = [["عمود اعمدة عمدان عواميد","column columns"],["فيلا فيلة فلة فلل فيلات","villa"],["شقة شقق وحدة سكنية",""],["جار مجاور مجاورين",""],["سيارة سيارات عربية عربيات","vehicle car"],["كمرة كمرات جسر ساقط","beam beams كمرات"],["بلاطة بلاطات سقف سقوف سلاب","slab slabs"],["خرسانة باطون","concrete"],["حديد تسليح سيخ اسياخ اشاير","reinforcement rebar bars"],["غطاء كفر","cover الغطاء"],["اساسات قواعد قاعدة لبشة","foundation footing"],["خوازيق خازوق ركائز","piles pile"],["ارتفاع علو","height"],["اقصى اكبر ماكس","maximum الأقصى"],["اقل ادنى مينيمم","minimum الأدنى"],["سلم درج سلالم درجات","stair stairway riser tread"],["درابزين","guard handrail"],["باب ابواب","door doors"],["مخرج مخارج","egress exit"],["ممر ممرات","corridor"],["حريق حرائق","fire"],["رشاشات مرشات","sprinkler"],["عزل عازل","insulation waterproofing"],["دهان دهانات بوية طلاء","paint coating"],["لياسة محارة","plaster"],["بلوك طوب طابوق","masonry block brick"],["تربة تراب","soil"],["دمك دك ضغط","compaction"],["اسفلت زفت سفلتة اسفلتية","asphalt bituminous"],["ري سقاية سقي","irrigation"],["شجر اشجار نخيل نخل تشجير شجيرات","tree trees planting palm"],["كابل كابلات سلك اسلاك","cable conductor"],["تاريض ارضي","grounding earthing"],["صرف تصريف","drainage sewer"],["تكييف","conditioning hvac"],["تهوية","ventilation"],["زلازل زلزال","seismic earthquake"],["رياح هواء","wind"],["ميل ميول انحدار","slope grade gradient"],["حارة حارات مسار مسارات مسرب","lane lanes"],["كتف اكتاف","shoulder"],["سرعة","speed"],["معالجة انضاج ايناع","curing"],["صب سكب","placing casting pouring"],["حرارة","temperature"],["اختبار اختبارات فحص تجربة","test testing"],["موقف مواقف جراج باركينج","parking"],["منحدر رامب منحدرات","ramp"],["مصعد مصاعد اسانسير","elevator lift"],["بيارة بيارات","septic seepage"],["فاصل فواصل","joint joints"],["شدة شدات قوالب فرم","formwork shuttering forms"],["لحام","weld welding"],["عبارة عبارات","culvert culverts"],["بردورة بردورات","curb kerb"],["رصيف ارصفة","sidewalk"],["تبليط بلاط","tile paving"],["سور اسوار تسوير سياج","fence wall"],["حفر حفريات حفرية","excavation"],["ردم دفان","backfill embankment"],["ركام زلط حصى","aggregate"],["رمل","sand"],["اسمنت سمنت","cement"],["ماء مياه","water"],["اضافات اضافة","admixture admixtures"],["هبوط سلامب قوام","slump consistency"],["مقاومة اجهاد","strength"],["كسر مكعبات مكعب اسطوانة","compressive cylinder cube"],["فك ازالة افك نفك تفك يفك تزال اشيل","removal striking"],["بوصلات تراكب وصلة","lap splice"],["شروخ شرخ تشقق تشققات شقوق","crack cracks"],["صدا تاكل","corrosion"],["انارة اضاءة","lighting illumination"],["عمق","depth"],["عرض","width"],["سمك سماكة تخانة","thickness"],["مسافة مسافات تباعد بعد","spacing distance"],["قطر","diameter"],["حواجز حاجز مصدات","barrier barriers"],["لوحة لوحات","sign signs"],["اشارة اشارات","signal signals"],["علامات تخطيط خطوط","markings marking"],["جودة","quality"],["عينة عينات","sample samples"],["نافذة شباك نوافذ","window"],["غرفة غرف","room"],["ارتداد ارتدادات ردود","setback"],["ملحق ملاحق","annex"],["قبو بدروم","basement"],["حمام حمامات مرحاض مراحيض","toilet"],["معاق معاقين اعاقة","disabled accessible"],["مستودع مستودعات مخزن مخازن","warehouse storage"],["تبريد مبرد ثلاجة","cold refrigeration"],["مصنع مصانع","factory"],["مشتل مشاتل شتلات","nursery"],["سماد تسميد اسمدة","fertilizer"],["افات حشرات مبيدات","pest pesticide"],["بذور بذار تقاوي","seed seeds"],["حصاد جني","harvest"],["سد سيول سيل فيضان","flood"],["خزان خزانات","tank reservoir"],["انبوب انابيب ماسورة مواسير","pipe pipes"],["عمالة عمال","workers"],["غرامة غرامات عقوبة","penalty fine"],["مخالفة مخالفات","violation"],["طفاية طفايات","extinguisher"],["نفايات مخلفات","waste"],["شاحنة شاحنات","truck"],["جسة جسات","boring borehole"],["بلكونة بلكونات شرفة شرفات","balcony"],["مظلة مظلات","shade"],["شمسية شمسي","solar"],["امتى متى موعد مواعيد",""],["ازاي كيف طريقة",""]].map(([a, b]) => [new Set(toks(a)), toks(b)]);
/* ---------- الكشّاف ---------- */
const XV = 2;
/* سطر لكل كلمة مرتّب أبجدياً: كلمة⇥مقطع,تكرار,… — يُبحث فيه مباشرة بلا تحليل، فيفتح الكود البارد في أجزاء من الثانية */
function build(ch) { const M = new Map(), len = []; ch.forEach((c, i) => { const f = new Map(), T = toks(c[3]); T.forEach(w => f.set(w, (f.get(w) || 0) + 1)); toks(c[2]).forEach(w => f.set(w, (f.get(w) || 0) + 2)); len.push(T.length); for (const [w, n] of f) { let a = M.get(w); if (!a) M.set(w, a = []); a.push(i, Math.min(n, 99)); } });
  return JSON.stringify(len) + "\n" + [...M.keys()].sort().map(w => w + "\t" + M.get(w).join(",")).join("\n") + "\n"; }
function find(x, w) { let lo = x.s, hi = x.t.length; const t = x.t; while (lo < hi) { let m = (lo + hi) >> 1, a = t.lastIndexOf("\n", m - 1) + 1; if (a < x.s) a = x.s; const b = t.indexOf("\t", a); if (b < 0) return null; const k = t.slice(a, b); if (k === w) return t.slice(b + 1, t.indexOf("\n", b)).split(","); if (k < w) { lo = t.indexOf("\n", b) + 1; } else hi = a; } return null; }
const MEM = { X: new Map(), T: new Map(), Q: null, qv: -1, I: null, at: 0 };
async function idxNow() { if (MEM.I && Date.now() - MEM.at < 4000) return MEM.I; MEM.I = await index(); MEM.at = Date.now(); return MEM.I; }
async function text(m) { const o = MEM.T.get(m.id); if (o && o.at === m.at) return o.ch; const v = await store().get("d_" + m.id, { type: "json" }); if (!v) return null; const ch = JSON.parse(unpack(v.gz)); MEM.T.set(m.id, { at: m.at, ch }); return ch; }
async function ix(m) { const o = MEM.X.get(m.id); if (o && o.at === m.at) return o; let v = null; try { v = await store().get("x_" + m.id, { type: "json" }); } catch (e) {} let t;
  if (v && v.v === XV && v.at === m.at) t = unpack(v.gz); else { const ch = await text(m); if (!ch) return null; t = build(ch); try { await store().setJSON("x_" + m.id, { v: XV, at: m.at, gz: pack(t) }); } catch (e) {} }
  const e = t.indexOf("\n"), len = JSON.parse(t.slice(0, e)), r = { at: m.at, m, t, s: e + 1, len, sum: len.reduce((a, b) => a + b, 0) }; MEM.X.set(m.id, r); return r; }
async function load(ids) { const I = await idxNow(), L = Object.values(I.d).filter(m => !ids || !ids.length || ids.includes(m.id)); for (const k of MEM.X.keys()) if (!I.d[k]) { MEM.X.delete(k); MEM.T.delete(k); } return (await Promise.all(L.map(m => ix(m).catch(() => null)))).filter(Boolean); }
async function curated() { const I = await idxNow(); if (MEM.Q && MEM.qv === I.v) return MEM.Q; const Q = await qsRaw(), out = []; for (const id of Object.keys(Q)) if (I.d[id]) (Q[id].c || []).forEach(x => out.push({ id, i: x.i, s: x.s, q: x.q, k: flat(x.q), T: [...new Set(toks(x.q))], S: [...new Set(toks(x.s))] })); MEM.Q = out; MEM.qv = I.v; return out; }
export async function warm() { const X = await load(); await curated(); return { ok: true, n: X.length }; }
/* ---------- البحث ---------- */
const NUMU = /\d(?:[.,]\d+)?\s*\)?\s*(?:مم|ملم|سم|متر|مترا|أمتار|م\b|م |%|٪|في المائة|بالمائة|درجة|يوم|ساعة|ساعات|دقيقة|كم|كجم|كيلو|لكس|ميجا|نيوتن|mm|cm|m\b|MPa|psi|kg|°|days?|hours?)/;
const ASK = /(?:^|\s)(?:كام|كم|اقصي|ادني|اقل|اكبر|مساف\S*|نسب\S*|سمك|سماك\S*|عرض|ارتفاع|درجه|مده|قيمه|عدد|عمق|طول|قطر|مقاس\S*|ابعاد|امتي|متي|ميل|مساح\S*|وزن|ضغط|جرع\S*|كثاف\S*|مقاوم\S*|حد|حدود)(?=\s|$)/;
/* وحدة القياس المنتظرة حسب نوع السؤال */
const LEN = /\d\s*\)?\s*(?:مم|ملم|مليمتر\S*|ملي\S*|سم|سنتيم\S*|متر\S*|أمتار|م(?=[\s.،)]|$)|كم|بوصة|mm|cm|m\b|in\b)|(?:متر|سم|مم|ملم|سنتيمتر\S*|أمتار)\s*\(?\d/;
const UNITS = [[/حراره/, /\d\s*\)?\s*(?:درج|°|º|م°|ْ|C\b|F\b)|درجة\s*\(?\d|درجات\s*\(?\d/], [/مساح|فرد/, /\d\s*\)?\s*(?:م\s*\(?2|م²|متر\S*\s*مربع|m2)|متر\S* مربع/], [/مده|يوم|متي|امتي|زمن|وقت|عمر|ساع/, /\d\s*\)?\s*(?:يوم|أيام|ساع|دقيق|دقائق|شهر|أشهر|أسبوع|سنة|سنوات|ثاني|days?|hours?|min)|ساعة|يومًا|أيام/], [/نسب|ميل|دمك|فراغات|انحدار/, /\d\s*\)?\s*(?:%|٪|في الم|بالم|درجة)|(?:%|٪)\s*\d|\d\s*:\s*\d/], [/مسافه|مسافات|ارتفاع|عرض|عمق|سمك|سماك|طول|قطر|مقاس|ابعاد|غطاء|بعد|ارتداد|تباعد|هبوط/, LEN], [/مقاوم|اجهاد|ضغط/, /\d\s*\)?\s*(?:ميجا|نيوتن|كجم|كيلو|MPa|N\/|kg|psi|بار)/], [/اضاء|اناره|لكس/, /\d\s*\)?\s*(?:لكس|لوكس|lux|cd|كانديلا|شمع)/i], [/سرعه/, /\d\s*\)?\s*(?:كم|متر|م\/)/], [/غرام|عقوب/, /ريال|غرامة/]];
/* الكلمات العامة في السؤال وزنها أقل من موضوعه */
const SOFT = new Set(toks("اقصى اكبر ادنى اقل حد حدود مطلوب مطلوبة قيمة نسبة مقدار عدد اشتراطات شروط متطلبات مواصفات طريقة كيفية انواع نوع maximum minimum الأقصى الأدنى requirements"));
function sents(t) { /* جُمل المقطع بعد وصل الأسطر المكسورة، مع إبقاء بنود القوائم منفصلة */
  const J = []; t.split("\n").forEach(l => { l = l.trim(); if (!l) return; const p = J[J.length - 1], li = /^(?:[-–•●▪*]|[.]?\d{1,2}[.)\-]\s|[أ-ي][.)\-]\s|\([\dأ-ي]{1,2}\)|\d{1,3}(?:[-.]\d{1,3}){1,5}\s|جدول|شكل)/.test(l); if (p != null && !li && !/[.:؛!؟]$/.test(p)) J[J.length - 1] = p + "\n" + l; else J.push(l); });
  const out = []; J.forEach(x => { let a = 0; for (const m of x.matchAll(/[.؛!؟](?=\s)(?!\s*\d)/g)) { const e = m.index + 1; if (e - a > 45) { out.push(x.slice(a, e).trim()); a = e; } } const r = x.slice(a).trim(); if (r) { if (r.length < 25 && out.length && a) out[out.length - 1] += " " + r; else out.push(r); } }); return out; }
export async function search(q, o = {}) { q = String(q || "").slice(0, 600); const X = await load(o.ids), nq = norm(q), base = [...new Set(toks(q))], n = o.n || 8; if (!X.length) return { hits: [], docs: 0 };
  const con = base.map(w => { const S = new Map([[w, 1]]); SYN.forEach(([a, b]) => { if (a.has(w)) { a.forEach(x => { if (!S.has(x)) S.set(x, .8); }); b.forEach(x => { if (!S.has(x)) S.set(x, /^[a-z]/.test(x) ? .9 : .7); }); } }); return S; });
  let N = 0, sum = 0; X.forEach(x => { N += x.len.length; sum += x.sum; }); const avg = sum / Math.max(1, N), P = new Map(), all = new Set(); con.forEach(S => S.forEach((v, w) => all.add(w)));
  const sec = (q.match(/\d{1,4}(?:[-.]\d{1,3}){1,5}/) || [])[0]; if (sec) all.add(sec);
  all.forEach(w => { const L = X.map(x => find(x, w)); let d = 0; L.forEach(a => { if (a) d += a.length / 2; }); if (d) P.set(w, { L, idf: Math.log(1 + (N - d + .5) / (d + .5)) }); });
  /* وزن كل مفهوم = ندرة أندر ألفاظه؛ المفاهيم العامة أخف */
  const cw = con.map((S, j) => { const r = P.get(base[j]); let m = r ? r.idf : 0; if (!r) S.forEach((v, w) => { const p = P.get(w); if (p) m = Math.max(m, p.idf * v); }); return (m || 6) * (SOFT.has(base[j]) ? .35 : 1); }), tot = cw.reduce((a, b) => a + b, 0) || 1, R = [];
  X.forEach((x, di) => { const sc = new Map(); con.forEach((S, j) => { const best = new Map(); S.forEach((v, w) => { const p = P.get(w), a = p && p.L[di]; if (!a) return; for (let k = 0; k < a.length; k += 2) { const i = +a[k], f = +a[k + 1], z = v * p.idf * f * 2.2 / (f + 1.2 * (.4 + .6 * x.len[i] / avg)); if (!(best.get(i) > z)) best.set(i, z); } }); const g = SOFT.has(base[j]) ? .4 : 1; best.forEach((z, i) => { let e = sc.get(i); if (!e) sc.set(i, e = [0, 0]); e[0] += z * g; e[1] += cw[j]; }); });
    sc.forEach((e, i) => { const cov = e[1] / tot; R.push([e[0] * (.25 + .75 * cov * cov), di, i, cov]); }); });
  R.sort((a, b) => b[0] - a[0]); const top = R.slice(0, 160); if (sec) { const p = P.get(sec); if (p) p.L.forEach((a, di) => { if (a) for (let k = 0; k < a.length; k += 2) if (!top.some(t => t[1] === di && t[2] === +a[k])) top.push([1, di, +a[k], .3]); }); }
  const D = [...new Set(top.map(t => t[1]))], TX = new Map(await Promise.all(D.map(async di => [di, await text(X[di].m)])));
  const wantN = ASK.test(nq), UN = UNITS.filter(u => u[0].test(nq)).map(u => u[1]), codey = !/اختبار|مواصف|معيار|astm|aashto/.test(nq), alt = con.map(S => new Set(S.keys())), bi = []; for (let j = 0; j < base.length - 1; j++) bi.push(j);
  const out = top.map(([s, di, i, cov]) => { const c = (TX.get(di) || [])[i]; if (!c || c[3].trim().length < 20) return null; const T = toks(c[2] + " " + c[3]), pos = alt.map(A => { const r = []; T.forEach((w, k) => { if (A.has(w)) r.push(k); }); return r; });
    let ph = 0; bi.forEach(j => { if (pos[j].some(a => pos[j + 1].some(b => b - a > 0 && b - a < 4))) ph += Math.min(cw[j], cw[j + 1]); }); s *= 1 + .55 * ph / tot;
    const H = new Set(toks(c[2])); let h = 0; alt.forEach((A, j) => { if ([...A].some(w => H.has(w))) h += cw[j]; }); s *= 1 + .5 * h / tot;
    /* الجملة الأقرب للسؤال داخل المقطع */
    const SS = sents(c[3]); let bs = -1, bk = 0; SS.forEach((t, k) => { const W = new Set(toks(t)); let v = 0; alt.forEach((A, j) => { if (W.has(base[j])) v += cw[j]; else if ([...A].some(w => W.has(w))) v += cw[j] * .85; }); v /= tot; if (wantN || UN.length) { const z = t.replace(/^[\d\s.\-)(]+/, ""), u = UN.length ? UN.some(r => r.test(z)) : NUMU.test(z); if (wantN) v += u ? .35 : (UN.length ? -.05 : /\d/.test(z) ? .1 : 0); else if (u) v += .12; } if (/(?:يجب|لا يقل|لا تقل|لا يزيد|لا تزيد|الأدنى|الأقصى|أقصى|يسمح|shall|minimum|maximum)/.test(t)) v += .08; if (/^(?:شكل|جدول|الشكل|الجدول)\s/.test(t)) v -= .2; if (codey && (t.match(/\b[A-Z]{1,5}\s?-?\d{2,5}|ASTM|AASHTO/g) || []).length > 2) v -= .35; if (t.length < 30) v -= .15; if (/^\d{1,3}(?:[-.]\d{1,3})+/.test(t) && t.length < 80) v -= .3; if (v > bs) { bs = v; bk = k; } });
    let a = SS[bk] || ""; if (/:$/.test(a.trim())) for (let k = bk + 1; k < SS.length && k < bk + 9 && a.length < 650; k++) a += "\n" + SS[k]; else if (a.length < 70 && SS[bk + 1]) a += "\n" + SS[bk + 1];
    s *= .1 + Math.pow(Math.max(0, bs), 1.8) * 1.4; if (/^m(?:pave|mill|oil)$/.test(X[di].m.id)) s *= .85; if (sec && c[1] === sec) s += 60; const m = X[di].m; return { id: m.id, code: m.code, t: m.t, ed: m.ed, url: m.url, i, p: c[0], sn: c[1], st: c[2], text: c[3], a: a.slice(0, 900), s: Math.round(s * 10) / 10, cov: Math.round(cov * 100) / 100, fit: Math.round(bs * 100) / 100 }; }).filter(Boolean).sort((a, b) => b.s - a.s);
  const per = {}, res = [], seen = new Set(), cap = (o.ids || []).length === 1 ? n : Math.ceil(n * .6); for (const h of out) { if (res.length >= n) break; const k = flat(h.a).slice(0, 90); if (seen.has(k) || (per[h.id] = (per[h.id] || 0) + 1) > cap) continue; seen.add(k); res.push(h); }
  return { hits: res, docs: X.length, words: base }; }
export async function read(id, i) { const I = await idxNow(), m = I.d[String(id)]; if (!m) return { error: "الكود غير موجود" }; const ch = await text(m); if (!ch) return { error: "الكود غير موجود" }; i = Math.min(ch.length - 1, Math.max(0, parseInt(i, 10) || 0)); const a = Math.max(0, i - 2); return { ok: true, m, at: i, ch: ch.slice(a, i + 4).map((c, k) => ({ i: a + k, p: c[0], sn: c[1], st: c[2], text: c[3] })), n: ch.length }; }
/* ---------- الإجابة: من المحتوى المحفوظ فقط ---------- */
/* موضوعات تخص كود البناء: إن لم يكن الكود مُضافاً نقول ذلك صراحةً بدل عرض نص من نطاق آخر كأنه الجواب */
const TOPIC = [["sbc304", "عمود اعمدة كمرة كمرات بلاطة سقف خرساني كانات تراكب وصلات اسياخ غطاء خرساني تسليح نحافة"], ["sbc301", "حمل احمال حي ميت رياح زلازل"], ["sbc303", "اساسات قواعد لبشة خوازيق تربة تاسيس جسات"], ["sbc306", "هنجر هناجر حديد منشآت معدنية لحام براغي جمالون"], ["sbc305", "بلوك طوب مونة"], ["sbc401", "كهرباء كابل كابلات لوحة قاطع تاريض مفتاح فيش"], ["sbc501", "تكييف تهوية دكت مجاري هواء"], ["sbc701", "سباكة صرف مواسير مرحاض مغسلة حنفية"], ["sbc801", "حريق رشاشات اطفاء انذار طفاية"], ["sbc201", "سلم درج درابزين مخرج ممر ارتفاع مبنى ادوار"], ["sbc601", "عزل حراري طاقة"], ["sbc1201", "غاز"]].map(([a, b]) => [a, new Set(toks(b))]);
/* أبعاد وقيم: كلمات تتكرر في كل الأسئلة، فلا تكفي وحدها للتطابق */
const GEN = new Set(toks("ارتفاع عرض سمك مسافة عمق طول قطر مساحة مدة درجة حرارة مقاومة ابعاد مقاس ميل بعد يوم ساعة وزن"));
const BLD = /مبني|مباني|فيلا|فلل|عماره|بيت|سكن|دور|ادوار|شقه|غرف/;
export async function ask(d) { const q = String(d.q || "").trim().slice(0, 600); if (q.length < 3) return { error: "اكتب سؤالك" }; const t0 = Date.now(), I = await idxNow(), ids = Array.isArray(d.ids) ? d.ids.map(String).filter(okId).slice(0, 90) : [];
  const full = async (id, i, s) => { const m = I.d[id], ch = m && await text(m), c = ch && ch[i]; return c ? { id, code: m.code, t: m.t, ed: m.ed, url: m.url, i, p: c[0], sn: c[1], st: c[2], text: c[3], a: s || "" } : null; };
  let best = null, status = "none";
  if (d.pick && I.d[d.pick.id]) { const C = (await curated()).find(x => x.id === d.pick.id && x.i === d.pick.i && x.k === flat(q)); best = await full(String(d.pick.id), parseInt(d.pick.i, 10) || 0, C ? C.s : ""); if (best) status = C ? "found" : "text"; }
  const [r, C] = await Promise.all([search(q, { ids, n: 8 }), curated()]);
  /* الأسئلة المراجَعة: تطابق كامل، أو كل كلمات السؤال موجودة في سؤال مراجَع */
  let rel = [];
  { const T = [...new Set(toks(q))], k = flat(q), W = w => SOFT.has(w) ? .4 : GEN.has(w) ? .7 : 1.3, eq = (w, L) => L.includes(w) || (/^[لب]/.test(w) && w.length > 2 && L.includes(w.slice(1))) || SYN.some(([a]) => a.has(w) && L.some(z => a.has(z))), L = [];
    if (T.length) C.forEach(x => { if (ids.length && !ids.includes(x.id)) return; let a = 0, A = 0, b = 0, B = 0, hard = 0; T.forEach(w => { A += W(w); if (eq(w, x.T)) { a += W(w); if (W(w) > 1) hard++; } else if (eq(w, x.S)) a += W(w) * .8; }); x.T.forEach(w => { B += W(w); if (eq(w, T)) b += W(w); }); if (!hard && x.k !== k) return; L.push({ x, a: a / A, b: b / B, v: x.k === k ? 9 : a / A * .65 + b / B * .35 }); });
    L.sort((x, y) => y.v - x.v); L.splice(12); const t = L.find(y => y.v > 1 || y.b >= .3);
    if (!best && t && t.a >= .88 && (t.v > 1 || T.length > 1)) { best = await full(t.x.id, t.x.i, t.x.s); if (best) { best.q = t.x.q; status = t.v > 1 || t.a >= .95 && t.b >= .74 && !L.some(y => y !== t && y.a >= .95 && y.v > t.v - .04) ? "found" : "near"; } }
    rel = L.filter(y => y.a >= .6 && !(best && best.q === y.x.q) && flat(y.x.q) !== k).slice(0, 5).map(y => ({ id: y.x.id, i: y.x.i, q: y.x.q })); }
  if (!best && r.hits.length) { const h = r.hits[0]; if (h.cov >= .56) { best = h; status = "near"; /* «الإجابة» للأسئلة المراجَعة فقط، وغيرها «أقرب نص» */ } }
  const QT = toks(q), heat = /درج[هة] (?:ال)?حرار/.test(norm(q)), miss = TOPIC.map(([id, S]) => [id, heat && id === "sbc201" ? 0 : QT.filter(w => S.has(w)).length]).filter(x => x[1] && !I.d[x[0]]).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([id]) => { const c = cat(id); return { id, code: c.code, t: c.t, src: c.src }; });
  const road = best && ["road", "agr"].includes(I.d[best.id].g), scope = !!(best && miss.length && (road || BLD.test(norm(q)) && !["bld", "str"].includes(I.d[best.id].g)));
  return { ok: true, status, best, scope: scope ? "النص من «" + best.t + "»، وقد يختلف عن المطلوب في المباني" : "", miss, rel, hits: r.hits.filter(h => !(best && h.id === best.id && h.i === best.i)).slice(0, 7), docs: r.docs, ms: Date.now() - t0 }; }
