// netlify/edge-functions/gate.js — بوابة المنصة: لا يُفتح شيء من الموقع إلا بعد تسجيل الدخول أو برابط عرض صالح
// المسؤول: كوكي reef_s (جلسة موقّعة تصدرها دالة share عند الدخول باسم المستخدم وكلمة المرور)
// رابط العرض (?s / ?att / ?fv / ?tk): يُتحقق من الرمز على الخادم، ثم يُعطى الزائر كوكي reef_v للملفات والدوال المساعدة
const enc = new TextEncoder();
const PUB = /^\/(fonts\/|favicon|robots\.txt$|media\/reef-logo-w\.png$)/;
const b64u = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s) => { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; return atob(s); };
const SEC = () => { try { return (globalThis.Netlify && Netlify.env.get("SHARE_ADMIN_KEY")) || ""; } catch (e) { return ""; } };
async function hmac(secret, msg) { const k = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64u(new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(msg)))); }
function eq(a, b) { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
export async function verify(tok, kind, secret) { secret = secret || SEC(); tok = String(tok || ""); const i = tok.indexOf("."); if (!secret || i < 10 || tok.length > 600) return null;
  const p = tok.slice(0, i); if (!eq(tok.slice(i + 1), await hmac(secret, "reef:" + p))) return null;
  let o; try { o = JSON.parse(decodeURIComponent(escape(unb64u(p)))); } catch (e) { return null; } return (o && o.k === kind && o.e > Date.now()) ? o : null; }
export async function sign(kind, ttlMs, extra, secret) { secret = secret || SEC(); if (!secret) return "";
  const p = b64u(enc.encode(JSON.stringify(Object.assign({ k: kind, e: Date.now() + ttlMs }, extra || {})))); return p + "." + await hmac(secret, "reef:" + p); }
const cookie = (h, n) => { const m = String(h || "").match(new RegExp("(?:^|;\\s*)" + n + "=([^;]+)")); return m ? decodeURIComponent(m[1]) : ""; };
/* صفحات الحضور والمهام لا تحتاج بيانات المحفظة: تُحذف البيانات المضمّنة من الصفحة قبل إرسالها */
export function strip(html) {
  const cut = (h, start, repl) => { const i = h.indexOf(start); if (i < 0) return h; const j = h.indexOf("\n", i); return j < 0 ? h : h.slice(0, i) + repl + h.slice(j); };
  html = cut(html, "const SNAPSHOT=[", "const SNAPSHOT=[];");
  html = cut(html, "var CANCELLED_BASE=[", "var CANCELLED_BASE=[];");
  html = cut(html, "var PAY_SNAP={", 'var PAY_SNAP={"at":"","p":{}};');
  html = cut(html, "var PHIST={", 'var PHIST={"d":[],"p":{},"v":{}};');
  const i = html.indexOf("var STG_SNAP={"); if (i >= 0) { const j = html.indexOf("\n", i); try { const o = JSON.parse(html.slice(i + 13, j).replace(/;\s*$/, "")); html = html.slice(0, i) + "var STG_SNAP=" + JSON.stringify({ at: o.at || "", rows: [], std: o.std || {} }) + ";" + html.slice(j); } catch (e) {} }
  return html;
}
export function loginPage(msg) {
  const bars = [38, 62, 48, 80, 56, 92, 70].map((h, k) => `<i style="--h:${h}%;--d:${(0.9 + k * 0.08).toFixed(2)}s"></i>`).join("");
  const pts = [[6, 0], [14, 3.2], [24, 1.4], [33, 5.1], [44, 2.4], [56, 6.6], [66, 7.4], [74, 4.3], [83, 0.8], [92, 3.8]].map(([x, d]) => `<i class="pt" style="left:${x}%;animation-delay:${d}s"></i>`).join("");
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#0B3322"><title>برنامج ريف · تسجيل الدخول</title>
<style>@font-face{font-family:"Expo Arabic";src:url(/fonts/ExpoArabic-Medium.ttf) format("truetype");font-display:swap}
:root{--g0:#06190F;--g1:#0B3322;--g2:#165234;--g3:#2F7D52;--g4:#5FC08C;--au:#C9A96E;--au2:#EBD29A;--ink:#16241C;--mut:#6B7A72;--bd:#E3E6DF}
*{box-sizing:border-box;margin:0}html,body{min-height:100%}
body{font-family:"Expo Arabic",system-ui,sans-serif;color:#fff;-webkit-font-smoothing:antialiased;overflow-x:hidden;position:relative;isolation:isolate;min-height:100vh;min-height:100dvh;background:radial-gradient(ellipse 70% 60% at 50% 45%,#17573A 0%,var(--g1) 55%,var(--g0) 100%)}
/* ===== الخلفية ===== */
.bg{position:fixed;inset:0;z-index:-1;overflow:hidden;pointer-events:none}
.blob{position:absolute;border-radius:50%;filter:blur(70px);animation:fl 18s ease-in-out infinite alternate}
.b1{width:560px;height:560px;background:#2C7A50;top:-200px;right:-160px;opacity:.6}
.b2{width:520px;height:520px;background:#8A6B33;bottom:-240px;left:-180px;opacity:.42;animation-duration:22s;animation-delay:-6s}
.b3{width:380px;height:380px;background:#1E8A63;bottom:-120px;right:18%;opacity:.3;animation-duration:26s;animation-delay:-11s}
.b4{width:300px;height:300px;background:#C9A96E;top:8%;left:12%;opacity:.16;animation-duration:30s;animation-delay:-3s}
@keyframes fl{0%{transform:translate(0,0) scale(1)}50%{transform:translate(50px,30px) scale(1.12)}100%{transform:translate(-30px,60px) scale(.95)}}
.grid{position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.04) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.04) 1px,transparent 1px);background-size:48px 48px;mask-image:radial-gradient(ellipse 75% 70% at 50% 50%,#000 25%,transparent 80%);-webkit-mask-image:radial-gradient(ellipse 75% 70% at 50% 50%,#000 25%,transparent 80%)}
.orb{position:absolute;width:min(1100px,160vw);aspect-ratio:1;left:50%;top:50%;transform:translate(-50%,-50%)}
.orb svg{width:100%;height:100%;overflow:visible}.orb .r{fill:none;stroke:rgba(235,210,154,.13);stroke-width:.25}.orb .rd{fill:none;stroke:rgba(235,210,154,.32);stroke-width:.35;stroke-dasharray:.9 3}
.spin{transform-origin:100px 100px;animation:sp 80s linear infinite}.spin2{transform-origin:100px 100px;animation:sp 50s linear infinite reverse}.spin3{transform-origin:100px 100px;animation:sp 34s linear infinite}
@keyframes sp{to{transform:rotate(360deg)}}.sat{fill:var(--au2);filter:drop-shadow(0 0 1.5px #EBD29A)}.sat.g{fill:var(--g4);filter:drop-shadow(0 0 1.5px #5FC08C)}
.pt{position:absolute;bottom:-12px;width:4px;height:4px;border-radius:50%;background:var(--au2);opacity:0;box-shadow:0 0 10px 2px rgba(235,210,154,.5);animation:up 11s linear infinite}
@keyframes up{0%{transform:translateY(0);opacity:0}12%{opacity:.85}100%{transform:translateY(-105vh);opacity:0}}
.bg:after{content:"";position:absolute;inset-inline:0;bottom:0;height:4px;background:linear-gradient(90deg,transparent,var(--au),var(--au2),var(--au),transparent)}
/* ===== المحتوى ===== */
.wrap{min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:34px 18px 70px;gap:26px;position:relative}
.brand{display:flex;flex-direction:column;align-items:center;gap:14px;text-align:center;animation:in .9s both}
.brand img{height:62px;width:auto;filter:drop-shadow(0 6px 18px rgba(0,0,0,.25))}
.kk{display:inline-flex;align-items:center;gap:9px;padding:6px 14px;border-radius:999px;background:rgba(235,210,154,.12);border:1px solid rgba(235,210,154,.35);color:var(--au2);font-size:13px;backdrop-filter:blur(6px)}
.kk i{width:7px;height:7px;border-radius:50%;background:var(--au2);animation:pl 2s infinite}@keyframes pl{0%{box-shadow:0 0 0 0 rgba(235,210,154,.6)}100%{box-shadow:0 0 0 10px rgba(235,210,154,0)}}
.stage{position:relative;width:100%;max-width:430px}
/* بطاقات زجاجية حول الفورم */
.gc{position:absolute;z-index:0;padding:14px 16px;border-radius:18px;color:#fff;background:linear-gradient(150deg,rgba(255,255,255,.15),rgba(255,255,255,.04));border:1px solid rgba(255,255,255,.17);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 24px 50px -24px rgba(0,0,0,.65),inset 0 1px 0 rgba(255,255,255,.14);animation:pop .9s both,bob 7s ease-in-out infinite}
.gc small{display:block;font-size:11.5px;color:#BBD3C4}.gc b{font-size:17px;font-weight:800}
@keyframes bob{0%,100%{translate:0 0}50%{translate:0 -12px}}@keyframes pop{from{opacity:0;transform:scale(.85)}to{opacity:1;transform:none}}
.c1{right:calc(100% + 54px);top:6%;width:236px;display:flex;align-items:center;gap:12px;animation-delay:.5s,0s}
.c1 svg{width:60px;height:60px;flex:none;transform:rotate(-90deg)}.c1 .t{fill:none;stroke:rgba(255,255,255,.14);stroke-width:7}.c1 .f{fill:none;stroke:url(#gg);stroke-width:7;stroke-linecap:round;stroke-dasharray:0 176;animation:rg 2.2s 1s cubic-bezier(.2,.8,.2,1) forwards}
@keyframes rg{to{stroke-dasharray:118 176}}
.c2{left:calc(100% + 54px);top:2%;width:226px;animation-delay:.65s,-2.3s}
.bars{display:flex;align-items:flex-end;gap:7px;height:76px;margin-top:10px}.bars i{flex:1;height:var(--h);border-radius:6px 6px 3px 3px;background:linear-gradient(180deg,var(--au2),#2F7D52);transform-origin:bottom;transform:scaleY(0);animation:gr 1s var(--d) cubic-bezier(.2,.8,.2,1) forwards}.bars i:nth-child(6){background:linear-gradient(180deg,#F7E6BC,var(--au))}
@keyframes gr{to{transform:scaleY(1)}}
.c3{right:calc(100% + 30px);bottom:8%;width:256px;display:flex;align-items:center;gap:12px;animation-delay:.8s,-4.6s}
.c3 .pin{width:42px;height:42px;flex:none;border-radius:13px;display:grid;place-items:center;background:linear-gradient(135deg,var(--au),#8A6B33)}.c3 .pin svg{width:22px;height:22px}
.ok{margin-inline-start:auto;width:26px;height:26px;flex:none;border-radius:50%;background:rgba(95,192,140,.2);border:1px solid rgba(95,192,140,.6);display:grid;place-items:center;color:var(--g4)}
.ok svg{width:14px;height:14px;stroke-dasharray:20;stroke-dashoffset:20;animation:ck .6s 2s forwards}@keyframes ck{to{stroke-dashoffset:0}}
.c4{left:calc(100% + 34px);bottom:10%;width:232px;animation-delay:.95s,-1.2s}
.c4 .rw4{display:flex;align-items:center;gap:10px;margin-top:9px}.c4 .rw4 span{flex:1;height:7px;border-radius:9px;background:rgba(255,255,255,.12);overflow:hidden}.c4 .rw4 span i{display:block;height:100%;width:0;border-radius:9px;background:linear-gradient(90deg,#2F7D52,var(--au2));animation:wd 1.6s cubic-bezier(.2,.8,.2,1) forwards}
.c4 .rw4 em{font-style:normal;font-size:11px;color:#CFE2D6;width:54px}
@keyframes wd{to{width:var(--w)}}
/* ===== الفورم ===== */
form{position:relative;z-index:1;width:100%;padding:32px 30px 24px;border-radius:26px;color:var(--ink);background:rgba(255,255,255,.96);box-shadow:0 40px 90px -30px rgba(0,0,0,.65),0 0 0 1px rgba(255,255,255,.6),0 0 0 8px rgba(255,255,255,.06);animation:in .9s .2s both}
form:before{content:"";position:absolute;inset-inline:30px;top:0;height:3px;border-radius:0 0 4px 4px;background:linear-gradient(90deg,var(--au),var(--au2),var(--au))}
.hd{display:flex;align-items:center;gap:14px}
.av{width:54px;height:54px;flex:none;border-radius:17px;display:grid;place-items:center;background:linear-gradient(135deg,var(--g1),var(--g3));box-shadow:0 14px 26px -12px rgba(11,51,34,.7);position:relative}
.av:after{content:"";position:absolute;inset:-5px;border-radius:21px;border:1.5px dashed rgba(201,169,110,.65);animation:sp 14s linear infinite}.av svg{width:24px;height:24px}
.t1{font-size:25px;font-weight:800;color:var(--g1);line-height:1.3}.t2{margin-top:2px;color:var(--mut);font-size:14px}
.fld{margin-top:24px;display:grid;gap:15px}label{display:block;font-size:13px;color:#4A5A51;margin-bottom:7px}
.in{position:relative}.in>svg{position:absolute;inset-inline-start:14px;top:50%;transform:translateY(-50%);width:18px;height:18px;color:#94A39A;pointer-events:none;transition:.2s}
.in input{width:100%;height:52px;padding:0 46px;border:1px solid var(--bd);border-radius:14px;font:inherit;font-size:15.5px;background:#fff;outline:none;transition:.2s;color:var(--ink)}
.in input:focus{border-color:var(--g3);box-shadow:0 0 0 4px rgba(47,125,82,.13)}.in input:focus~svg{color:var(--g3)}
.eye{position:absolute;inset-inline-end:8px;top:50%;transform:translateY(-50%);width:36px;height:36px;border:0;background:none;border-radius:10px;cursor:pointer;color:#94A39A;display:grid;place-items:center}.eye:hover{background:#F1F4F1;color:var(--g2)}
.rm{margin-top:15px;font-size:13.5px;color:#4A5A51}.rm label{display:flex;align-items:center;gap:9px;margin:0;cursor:pointer}.rm input{width:18px;height:18px;accent-color:var(--g2)}
.go{position:relative;overflow:hidden;margin-top:22px;width:100%;height:54px;border:0;border-radius:14px;font:inherit;font-size:16px;font-weight:700;color:#fff;cursor:pointer;background:linear-gradient(135deg,var(--g1),var(--g3));box-shadow:0 16px 32px -14px rgba(11,51,34,.75);display:flex;align-items:center;justify-content:center;gap:10px;transition:transform .2s,box-shadow .2s}
.go:before{content:"";position:absolute;top:0;bottom:0;width:60%;left:-70%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.28),transparent);animation:sw 3.6s 1.5s ease-in-out infinite}@keyframes sw{0%{left:-70%}45%,100%{left:120%}}
.go:hover{transform:translateY(-2px)}.go:disabled{opacity:.7;transform:none;cursor:wait}.go svg{width:18px;height:18px}
.sp{width:18px;height:18px;border:2px solid rgba(255,255,255,.4);border-top-color:#fff;border-radius:50%;animation:sp .7s linear infinite;display:none}.go:disabled .sp{display:block}.go:disabled svg{display:none}
.er{min-height:6px;margin-top:12px;font-size:13.5px;color:#B0433A;text-align:center}.er:not(:empty){padding:10px;border-radius:12px;background:#FBEDEB;border:1px solid #F2D2CD;animation:sk .4s}
@keyframes sk{20%,60%{transform:translateX(-6px)}40%,80%{transform:translateX(6px)}}
.sec{margin-top:16px;padding-top:14px;border-top:1px solid var(--bd);display:flex;align-items:center;justify-content:center;gap:8px;color:var(--mut);font-size:12.5px}.sec svg{flex:none;width:17px;height:17px;color:var(--au)}
.cp{position:absolute;bottom:18px;inset-inline:0;text-align:center;font-size:12px;color:rgba(214,230,220,.6)}
@keyframes in{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
@media (max-width:1180px){.c1,.c3{right:calc(100% + 24px)}.c2,.c4{left:calc(100% + 24px)}.gc{transform-origin:center}.c1{width:210px}.c3{width:228px}.c2,.c4{width:200px}}
@media (max-width:1000px){.gc{display:none}}
@media (max-width:560px){.wrap{justify-content:flex-start;padding-top:40px;gap:22px}.brand img{height:50px}form{padding:26px 20px 20px;border-radius:22px}.t1{font-size:22px}.orb{width:900px}}
@media (prefers-reduced-motion:reduce){*,*:before,*:after{animation-duration:.01s!important;animation-iteration-count:1!important}}
</style></head><body>
<div class="bg" aria-hidden="true"><i class="blob b1"></i><i class="blob b2"></i><i class="blob b3"></i><i class="blob b4"></i><i class="grid"></i>
<div class="orb"><svg viewBox="0 0 200 200"><circle class="r" cx="100" cy="100" r="98"/><circle class="r" cx="100" cy="100" r="58"/>
<g class="spin"><circle class="rd" cx="100" cy="100" r="80"/><circle class="sat" cx="180" cy="100" r="1.1"/><circle class="sat g" cx="20" cy="100" r=".9"/><circle class="sat" cx="100" cy="20" r=".7"/></g>
<g class="spin2"><circle class="rd" cx="100" cy="100" r="68"/><circle class="sat" cx="100" cy="32" r="1"/><circle class="sat g" cx="100" cy="168" r=".8"/></g><g class="spin3"><circle class="sat" cx="190" cy="100" r=".8"/></g></svg></div>${pts}</div>
<div class="wrap">
<div class="brand"><img src="/media/reef-logo-w.png" alt="ريف السعودية"><span class="kk"><i></i>منصة مشاريع برنامج ريف · مكتب إدارة المشاريع</span></div>
<div class="stage">
<div class="gc c1" aria-hidden="true"><svg viewBox="0 0 70 70"><defs><linearGradient id="gg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F7E6BC"/><stop offset="1" stop-color="#C9A96E"/></linearGradient></defs><circle class="t" cx="35" cy="35" r="28"/><circle class="f" cx="35" cy="35" r="28"/></svg><div><small>الإنجاز العام</small><b>متابعة حيّة</b></div></div>
<div class="gc c2" aria-hidden="true"><small>الإنجاز الأسبوعي</small><div class="bars">${bars}</div></div>
<div class="gc c3" aria-hidden="true"><span class="pin"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg></span><div><small>زيارة ميدانية</small><b>تم رفع التقرير</b></div><span class="ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg></span></div>
<div class="gc c4" aria-hidden="true"><small>مراحل التنفيذ</small><div class="rw4"><em>التصميم</em><span><i style="--w:92%;animation-delay:1.2s"></i></span></div><div class="rw4"><em>الإنشاء</em><span><i style="--w:64%;animation-delay:1.4s"></i></span></div><div class="rw4"><em>التسليم</em><span><i style="--w:30%;animation-delay:1.6s"></i></span></div></div>
<form id="f" autocomplete="on">
<div class="hd"><div class="av"><svg viewBox="0 0 24 24" fill="none" stroke="#EBD29A" stroke-width="2" stroke-linecap="round"><rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.3" fill="#EBD29A"/></svg></div><div><div class="t1">تسجيل الدخول</div><div class="t2">أهلاً بك في منصة مشاريع ريف</div></div></div>
<div class="fld"><div><label for="u">اسم المستخدم</label><div class="in"><input type="text" id="u" name="username" autocomplete="username" dir="ltr" required autofocus><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg></div></div>
<div><label for="p">كلمة المرور</label><div class="in"><input type="password" id="p" name="password" autocomplete="current-password" dir="ltr" required><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg><button type="button" class="eye" id="ey" aria-label="إظهار كلمة المرور"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></button></div></div></div>
<div class="rm"><label><input type="checkbox" id="r" checked>تذكرني على هذا الجهاز لمدة 30 يوماً</label></div>
<button class="go" id="b" type="submit"><span class="sp"></span>دخول إلى المنصة<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><path d="m11 6-6 6 6 6"/></svg></button>
<div class="er" id="e">${msg || ""}</div>
<div class="sec"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/></svg>اتصال آمن — الوصول مقصور على المصرّح لهم</div></form>
</div>
<div class="cp">© برنامج ريف — المملكة العربية السعودية</div></div>
<script>(function(){var p=document.getElementById("p");document.getElementById("ey").onclick=function(){p.type=p.type==="password"?"text":"password";p.focus()};
document.getElementById("f").onsubmit=function(ev){ev.preventDefault();var b=document.getElementById("b"),e=document.getElementById("e");b.disabled=true;e.textContent="";
fetch("/.netlify/functions/share",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"login",u:document.getElementById("u").value,p:p.value,remember:document.getElementById("r").checked}),cache:"no-store"})
.then(function(r){return r.json()}).then(function(j){if(j&&j.ok){try{localStorage.setItem("reef_share_key",j.key)}catch(x){}location.replace("/")}else{e.textContent=(j&&j.error)||"تعذّر الدخول";b.disabled=false}})
.catch(function(){e.textContent="تعذّر الاتصال بالخادم";b.disabled=false})}})();</script></body></html>`;
}
const HTML_H = { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow", "x-frame-options": "SAMEORIGIN", "referrer-policy": "same-origin" };
export default async (request, context) => {
  const url = new URL(request.url), path = url.pathname;
  if (PUB.test(path)) return context.next();
  const ck = request.headers.get("cookie") || "";
  const admin = await verify(cookie(ck, "reef_s"), "a");
  const isPage = path === "/" || path === "/index.html";
  if (!isPage) { // باقي ملفات الموقع: للمسؤول أو لزائر رابط صالح فقط
    if (admin || await verify(cookie(ck, "reef_v"), "v")) return context.next();
    return new Response("غير مصرح", { status: 403, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
  }
  const q = url.searchParams; let pk = "", tok = "";
  for (const k of ["s", "att", "fv", "tk"]) if (q.get(k)) { pk = k; tok = q.get(k); break; }
  if (!pk) {
    if (!admin) return new Response(loginPage(""), { status: 200, headers: HTML_H });
    const r = await context.next(), h = new Headers(r.headers); h.set("cache-control", "no-store"); h.set("x-robots-tag", "noindex, nofollow");
    return new Response(r.body, { status: r.status, headers: h });
  }
  let g = null;
  if (/^[A-Za-z0-9_-]{16,64}$/.test(tok)) { try { const r = await fetch(new URL("/.netlify/functions/share", url), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "gate", p: pk, token: tok }) }); g = await r.json(); } catch (e) { g = null; } }
  if (!g || !g.ok) return new Response(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>رابط غير صالح</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;background:#f3f6f4;color:#1d2a23;text-align:center;padding:16px}.c{background:#fff;border:1px solid #dfe7e2;border-radius:16px;padding:28px 24px;max-width:360px}a{color:#1E5B3A}</style></head><body><div class="c"><h3>الرابط غير صالح أو انتهت صلاحيته</h3><p style="color:#6b7a72;font-size:14px">اطلب رابطاً جديداً من مسؤول المنصة.</p></div></body></html>`, { status: 404, headers: HTML_H });
  const r = await context.next(), h = new Headers(r.headers);
  h.set("cache-control", "no-store"); h.set("x-robots-tag", "noindex, nofollow"); h.delete("content-length"); h.delete("etag");
  const v = await sign("v", 12 * 36e5, { t: tok, p: pk, f: g.full ? 1 : 0 });
  if (v) h.append("set-cookie", "reef_v=" + v + "; Path=/; Max-Age=43200; HttpOnly; Secure; SameSite=Lax");
  if (admin || pk === "s" || pk === "fv") return new Response(r.body, { status: r.status, headers: h });
  return new Response(strip(await r.text()), { status: r.status, headers: h });
};
export const config = { path: "/*", excludedPath: ["/.netlify/*"] };
