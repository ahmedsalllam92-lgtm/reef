/* قاعدة المعرفة — استخراج نص ملفات الأكواد (PDF) وتقسيمه إلى مقاطع مرقمة بالبند والصفحة. يعمل في المتصفح وفي Node */
(function(G){
var AR=/[\u0621-\u064A]/;
function clean(s){ return String(s||"").replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF\u00AD]/g,"").normalize("NFKC").replace(/\u0640+/g,"").replace(/[\uE000-\uF8FF]/g,"•").replace(/[\u0660-\u0669]/g,function(d){ return d.charCodeAt(0)-1632; }).replace(/[\u0000-\u0008\u000B-\u001F]/g," "); }
/* أسطر الصفحة بترتيب الملف مع استعادة المسافات من مواضع الكلمات */
/* الأسطر العربية تُرتَّب حسب موضع الكلمات في الصفحة لا حسب ترتيب الحفظ (بعض الملفات تحفظ أجزاء السطر مبعثرة) */
function order(items){ var G=[], cur=null, ar=0, la=0; items.forEach(function(i){ if(!i.str) return; ar+=(i.str.match(/[\u0621-\u064A\uFB50-\uFDFF\uFE70-\uFEFC]/g)||[]).length; la+=(i.str.match(/[A-Za-z]/g)||[]).length; }); if(ar<40||ar<la) return items;
  items.forEach(function(i){ if(!i.str||!i.str.trim()) return; var T=i.transform||[1,0,0,1,0,0]; if(Math.abs(T[1])>.01*Math.abs(T[0]||1)){ G.push(cur={y:null,L:[i]}); cur=null; return; } var h=i.height||Math.abs(T[3])||8; if(!cur||Math.abs(cur.y-T[5])>Math.max(1.5,Math.min(cur.h,h)*.38)) G.push(cur={y:T[5],h:h,L:[]}); cur.L.push(i); if(h>cur.h){ cur.h=h; cur.y=T[5]; } });
  var out=[]; G.forEach(function(g){ var L=g.L; if(L.length>1&&L.some(function(i){ return /[\u0621-\u064A\uFB50-\uFDFF\uFE70-\uFEFC]/.test(i.str); })){ L=L.map(function(i,k){ return {i:i,k:k,r:i.transform[4]+(i.width||0)}; }).sort(function(a,b){ return b.r-a.r||a.k-b.k; });
      for(var a=0;a<L.length;a++){ var b=a; while(b<L.length&&!/[\u0621-\u064A\uFB50-\uFDFF\uFE70-\uFEFC]/.test(L[b].i.str)) b++; if(b-a>1){ var q=L.slice(a,b), ks=q.map(function(x){ return x.k; }), seq=Math.max.apply(null,ks)-Math.min.apply(null,ks)===ks.length-1; /* أجزاء الرقم المتتالية في الملف تبقى بترتيبها (15-3-2) */ q=seq?q.sort(function(x,y){ return x.k-y.k; }):q.reverse(); L=L.slice(0,a).concat(q,L.slice(b)); } a=Math.max(a,b-1); }
      L=L.map(function(x){ return x.i; }); }
    L.forEach(function(i,k){ out.push({str:i.str,transform:i.transform,width:i.width,height:i.height,hasEOL:k===L.length-1}); }); }); return out; }
function lines(items){ items=order(items); var out=[], cur="", p=null; function push(){ var t=clean(cur).replace(/[ \t]+/g," ").replace(/ ([،؛:.,)\]])/g,"$1").trim(); if(t) out.push(t); cur=""; }
  items.forEach(function(i){ if(!i.str&&!i.hasEOL) return; var T=i.transform||[1,0,0,1,0,0], h=i.height||Math.abs(T[3])||8, o={x:T[4],y:T[5],w:i.width||0,h:h};
    if(i.str){ if(p&&cur){ if(Math.abs(p.y-o.y)>Math.max(2,Math.min(p.h,o.h)*.7)) push(); else { var g=Math.max(o.x-(p.x+p.w),p.x-(o.x+o.w)), a=cur.slice(-1), b=i.str.charAt(0), mix=AR.test(a)!==AR.test(b)&&/[\w\u0621-\u064A%٪]/.test(a)&&/[\w\u0621-\u064A(]/.test(b); if((g>h*.13||mix)&&a!==" "&&b!==" ") cur+=" "; } } cur+=i.str; p=o; }
    if(i.hasEOL){ push(); p=null; } });
  push(); return out; }
/* بعض الملفات تحفظ «لا» معكوسة (اال، األ، ال تقل): نكتشفها ثم نصححها */
var LA="خلال ثلاث ثلاثة ثلاثين أعلاه السلامة سلامة سلامته البلاط بلاط بلاطة بلاطات البلاطات علامات العلامات علامة علاقة العلاقة علاج معالجات بلاستيك البلاستيك بلاستيكية البلاستيكية ملاحظة ملاحظات الملاحظات طلاء الطلاء الغلاف غلاف إغلاق الإغلاق إعلانات الإعلانات إعلان تلافي اختلاف الاختلاف اختلافات خلاط الخلاط خلاطة الخلاطات خلاطات الخلاطة ملاءمة ملائم ملائمة الملائمة صلاحية الصلاحية صلاحيات إصلاح الإصلاح إصلاحات الإصلاحات بلاغ إبلاغ الإبلاغ الأسلاك أسلاك سلاسة سلاسل تلاصق التلاصق ملاصق ملاصقة الملاصقة انزلاق الانزلاق انزلاقي الأملاح أملاح الكلاب الأحمال فلاتر الفلاتر استهلاك الاستهلاك هلاك الملاط ملاط الشلالات تلال التلال ظلال الظلال احتمالات الحالات حالات مجالات المجالات اتصالات الاتصالات كمالات الدلالات وكلاء العملاء الزلازل زلازل الزلزالي الاحتلال اعتلال التهلاك المقاولات مقاولات المعادلات معادلات معدلات المعدلات آلات الآلات الوصلات وصلات وصلاته الحمولات المركبات تفصيلات تسهيلات التسهيلات تعديلات التعديلات تحليلات التحليلات تشكيلات احتمالات عضلات فضلات مخلفات تلامس التلامس ملامس الملامس خلايا الخلايا جلاء إخلاء الإخلاء إملاء بلا فلا ولا لا كلا علاوة وعلاوة إلا سلالم السلالم سلاله تلاقي ملاحق الملاحق لاحق ملاك الملاك ملاحة الملاحة أفلام ستلام طلاق إطلاق الإطلاق انطلاق الانطلاق نطلاق مستهلاك اللاحق ولاية تلاوة صلابة الصلابة وصلابة صلادة الصلادة ثلاثي ثلاثية هلال خلاف بخلاف علاه بلاد البلاد جلالة الهلالي حلاقة غسالات دلالة طولانية".split(" ");
var FIX=null; function fixMap(){ if(FIX) return FIX; FIX={}; LA.forEach(function(w){ var b=w.replace(/لا/g,"ال"); if(b!==w) FIX[b]=w; }); return FIX; }
function broken(t){ var a=(t.match(/اال|األ|اإل|اآل/g)||[]).length, b=(t.match(/الا|الأ|الإ|الآ/g)||[]).length; return a>b&&a>5; }
function unswapW(w){ var M=fixMap(), pre="", m; if(w==="ال") return "لا"; if(w==="أال") return "ألا"; if(w==="إال") return "إلا"; if(/^[وف]ال$/.test(w)) return w[0]+"لا";
  if(!/^الست(يل|ين|ون|ائر|ار|ة|ه)/.test(w)) w=w.replace(/^الست(?=[خعيلبقمكثهردف][\u0621-\u064A]{2,})/,"لاست").replace(/^الخت(?=[بيل][\u0621-\u064A]{2,})/,"لاخت").replace(/^العت(?=[بم]ا)/,"لاعت");
  
  w=w.replace(/اآل/g,"الآ").replace(/األ/g,"الأ").replace(/األ/g,"الأ").replace(/اإل/g,"الإ").replace(/اال/g,"الا");
  if(/^[وفب]?خالف$/.test(w)) return w.replace("خالف","خلاف"); w=w.replace(/^([وف]?)لإل(?=..)/,"$1للإ").replace(/^([وف]?)لأل(?=..)/,"$1للأ").replace(/^([وفب]?)الئح/,"$1لائح").replace(/^([وفب]?)الفت(ة|ات)$/,"$1لافت$2").replace(/^الحق(ا|ًا|اً)$/,"لاحق$1").replace(/^([وف]?)ألي$/,"$1لأي");
  if(M[w]) return M[w]; m=w.match(/^([وفبكل]{1,2})(.{3,})$/); if(m&&M[m[2]]) return m[1]+M[m[2]];
  w=w.replace(/^([وف]?)الال(?!ت[زوقحصهفم]|تجا|تئ|لت)(?=.)/,"$1اللا").replace(/^([وف]?)لال(?=[^\u0647]..)/,"$1للا");
  w=w.replace(/^([وف]?)ألن$/,"$1لأن").replace(/^([وف]?)أل(?=[\u0621-\u064A]{2,})/,"$1لأ").replace(/^([وف]?)إل(?!ى|ي|ا$|زام|غاء|كترون|مام|حاق|ق)(?=[\u0621-\u064A]{2,})/,"$1لإ");
  w=w.replace(/^(.{2,}[^زح])الت(ها|هم|ه)?$/,"$1لات$2").replace(ROOT,function(x){ return x.replace("ال","لا"); });
  return w; }
var ROOT=/(إغالق|نزالق|ستالم|إتالف|عالقات|ختالف|أضالع|مالءم|يتالءم|تالئم|مالئم|إصالح|ستصالح|تالمس|مالمس|ستحالب|مالط|مالمح|مالحظ|مالحق|زالج|ستخالص|إطالق|طالؤ|هالمي|هؤالء|أسالك|خاللها|خالله|إيالء|ثالثون|بالغات|إخالء|إخالل|فوالذ|رحالت|تفاعالت|ألضالع|طالب$|استغالل|ستقالل|ختالل)/;
function repair(t){ return t.replace(/[\u0621-\u0652]+/g,unswapW); }
function lm(t){ return t.replace(/(^|[^\u0621-\u064A])([وفبك]?)امل(?=[\u0621-\u064A]{2,})/g,"$1$2الم"); }
/* عنوان بند: 2-7-2 المواد · 10.6.1 Minimum · SECTION 505 */
function head(l){ if(l.length>150||/\.{4,}/.test(l)) return null; var m=l.match(/^((?:[A-Z]{1,2})?\d{1,4}(?:[-.]\d{1,3}){1,5})[.:)]?\s*[-–:]?\s*(\S.*)$/); if(m&&/^[A-Za-z\u0621-\u064A(]/.test(m[2])&&!/^(مم|سم|م|كم|كجم|mm|cm|m|kg|kN|MPa|psi|ft|in|to|or|and|إلى|أو|و)\b/.test(m[2])&&!/^(مم|ملم|سم|م|م2|م3|كم|جم|كجم|كغم|إلى|الى|أو|درجة|متر|مترا|مترًا|أمتار|كيلو|كيلومتر|رطل|بوصة|قدم|يوم|يوما|يومًا|أيام|ساعة|ساعات|دقيقة|ثانية|سنة|سنوات|شهر|طن|لتر|لكس|فولت|أمبير|وات|ميجا|ميجاباسكال|نيوتن|ريال|مرة|مرات|المستخدمة|المذكورة|من|في|على|عن|بين|ص|هـ|ه)(\s|\/|:|$)/.test(m[2])) return {n:m[1],t:m[2].replace(/[:.]\s*$/,"").slice(0,110)};
  m=l.match(/^(?:SECTION|CHAPTER|Section|Chapter|APPENDIX|الفصل|الباب)\s+([\dA-Z]{1,5})\b[\s:–-]*(.*)$/); return m?{n:m[1],t:(m[2]||l).slice(0,110)}:null; }
/* pages: [ [سطر…], … ] ← مقاطع [صفحة، رقم البند، عنوانه، النص] */
function chunk(pages){ var all=pages.map(function(p){ return p.join("\n"); }).join("\n"), bad=broken(all), isLm=(all.match(/(^|\s)امل/g)||[]).length>8, seen={}, n=pages.length, out=[], sec={n:"",t:""};
  pages=pages.map(function(p){ return p.map(function(l){ if(bad) l=repair(l); if(isLm) l=lm(l); return l; }); });
  pages.forEach(function(p){ var u={}; p.forEach(function(l){ var k=l.replace(/\d+/g,"#").trim(); if(k.length<90&&!u[k]){ u[k]=1; seen[k]=(seen[k]||0)+1; } }); });
  var lim=Math.max(6,n*.25);
  pages.forEach(function(p,i){ var L=p.filter(function(l){ var k=l.replace(/\d+/g,"#").trim(); return k!=="#"&&k!=="•"&&!(seen[k]>lim&&k.replace(/[#\s]/g,"").length>3); });
    if(L.filter(function(l){ return /\.{5,}|(\. ){5,}/.test(l); }).length>4) return; /* فهرس */
    var buf=[], len=0; function flush(){ var t=buf.join("\n").trim(); if(t.length>25) out.push([i+1,sec.n,sec.t,t]); buf=[]; len=0; }
    L.forEach(function(l){ var h=head(l); if(h){ if(len>300) flush(); if(!len) sec=h; else if(!sec.n||h.n.indexOf(sec.n)!==0){ flush(); sec=h; } } else if(len>1150) flush(); buf.push(l); len+=l.length+1; }); flush(); });
  return {ch:out,fixed:bad}; }
async function fromPdf(lib,data,onP){ var d=await lib.getDocument({data:data,verbosity:0}).promise, pages=[], chars=0; for(var i=1;i<=d.numPages;i++){ var pg=await d.getPage(i), c=await pg.getTextContent({disableNormalization:true}), L=lines(c.items||[]); pages.push(L); chars+=L.join("").length; try{ pg.cleanup(); }catch(e){} if(onP) onP(i,d.numPages); }
  var r=chunk(pages); try{ d.destroy(); }catch(e){} return {pages:d.numPages||pages.length,np:pages.length,chars:chars,ch:r.ch,fixed:r.fixed,first:pages.slice(0,6).map(function(p){ return p.join("\n"); }).join("\n").slice(0,6000)}; }
G.KBX={clean:clean,fromPdf:fromPdf,chunk:chunk,lines:lines,repair:repair};
})(typeof window!=="undefined"?window:globalThis);
