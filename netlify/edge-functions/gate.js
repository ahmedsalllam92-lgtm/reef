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
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#0B3322"><title>برنامج ريف · تسجيل الدخول</title>
<style>@font-face{font-family:"Expo Arabic";src:url(/fonts/ExpoArabic-Medium.ttf) format("truetype");font-display:swap}
:root{--g0:#071F15;--g1:#0B3322;--g2:#165234;--g3:#2F7D52;--g4:#5FC08C;--au:#C9A96E;--au2:#EBD29A;--ink:#16241C;--mut:#6B7A72;--bd:#E3E6DF;--bg:#F7F4ED}
*{box-sizing:border-box;margin:0}html,body{height:100%}body{font-family:"Expo Arabic",system-ui,sans-serif;color:var(--ink);background:var(--bg);-webkit-font-smoothing:antialiased;overflow-x:hidden}
.w{min-height:100%;display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr)}
/* ===== اللوحة الخضراء ===== */
.br{position:relative;overflow:hidden;isolation:isolate;color:#fff;padding:40px 48px;display:flex;flex-direction:column;justify-content:space-between;background:linear-gradient(155deg,#12462D,var(--g1) 50%,var(--g0))}
.blob{position:absolute;border-radius:50%;filter:blur(60px);opacity:.75;z-index:-2;animation:fl 18s ease-in-out infinite alternate}
.b1{width:520px;height:520px;background:#2C7A50;top:-160px;inset-inline-end:-120px}
.b2{width:420px;height:420px;background:#8A6B33;bottom:-180px;inset-inline-start:-120px;opacity:.45;animation-duration:22s;animation-delay:-6s}
.b3{width:300px;height:300px;background:#1E8A63;top:40%;inset-inline-start:30%;opacity:.35;animation-duration:26s;animation-delay:-11s}
@keyframes fl{0%{transform:translate(0,0) scale(1)}50%{transform:translate(40px,30px) scale(1.12)}100%{transform:translate(-30px,50px) scale(.95)}}
.grid{position:absolute;inset:0;z-index:-1;background-image:linear-gradient(rgba(255,255,255,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.045) 1px,transparent 1px);background-size:46px 46px;mask-image:radial-gradient(ellipse 80% 70% at 60% 50%,#000 30%,transparent 80%);-webkit-mask-image:radial-gradient(ellipse 80% 70% at 60% 50%,#000 30%,transparent 80%)}
.br:after{content:"";position:absolute;inset-inline:0;bottom:0;height:4px;background:linear-gradient(90deg,transparent,var(--au),var(--au2),var(--au),transparent)}
/* مدارات */
.orb{position:absolute;z-index:-1;width:min(760px,95%);aspect-ratio:1;inset-inline-start:-14%;top:50%;transform:translateY(-46%);pointer-events:none}
.orb svg{width:100%;height:100%;overflow:visible}.orb .r{fill:none;stroke:rgba(235,210,154,.20);stroke-width:.35}.orb .rd{fill:none;stroke:rgba(235,210,154,.45);stroke-width:.5;stroke-dasharray:1.2 3.2}
.spin{transform-origin:100px 100px;animation:sp 60s linear infinite}.spin2{transform-origin:100px 100px;animation:sp 38s linear infinite reverse}.spin3{transform-origin:100px 100px;animation:sp 24s linear infinite}
@keyframes sp{to{transform:rotate(360deg)}}.sat{fill:var(--au2);filter:drop-shadow(0 0 2px #EBD29A)}.sat.g{fill:var(--g4);filter:drop-shadow(0 0 2px #5FC08C)}
/* جسيمات */
.pt{position:absolute;z-index:-1;width:4px;height:4px;border-radius:50%;background:var(--au2);opacity:0;box-shadow:0 0 10px 2px rgba(235,210,154,.5);animation:up 9s linear infinite}
@keyframes up{0%{transform:translateY(0);opacity:0}15%{opacity:.9}100%{transform:translateY(-70vh);opacity:0}}
.top{position:relative;display:flex;align-items:center;gap:18px;animation:in .9s both}.top img{height:56px;width:auto}.top span{border-inline-start:1px solid rgba(255,255,255,.25);padding-inline-start:18px;font-size:14px;line-height:1.6;color:#D5E6DB}
.hd{position:relative;max-width:470px;animation:in 1s .15s both}
.kk{display:inline-flex;align-items:center;gap:9px;padding:7px 15px;border-radius:999px;background:rgba(235,210,154,.12);border:1px solid rgba(235,210,154,.35);color:var(--au2);font-size:13px;margin-bottom:20px;backdrop-filter:blur(6px)}
.kk i{width:7px;height:7px;border-radius:50%;background:var(--au2);animation:pl 2s infinite}@keyframes pl{0%{box-shadow:0 0 0 0 rgba(235,210,154,.6)}100%{box-shadow:0 0 0 10px rgba(235,210,154,0)}}
.hd h1{font-size:46px;line-height:1.22;font-weight:800;letter-spacing:-.4px}
.hd h1 em{font-style:normal;background:linear-gradient(90deg,var(--au2),#F7E6BC,var(--au),var(--au2));background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:sh 6s linear infinite}@keyframes sh{to{background-position:-300% 0}}
.hd p{margin-top:16px;font-size:16px;line-height:1.9;color:#BFD6C8}
/* بطاقات زجاجية عائمة */
.scene{position:relative;height:250px;margin-top:10px}
.gc{position:absolute;padding:14px 16px;border-radius:18px;background:linear-gradient(150deg,rgba(255,255,255,.16),rgba(255,255,255,.05));border:1px solid rgba(255,255,255,.18);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 24px 50px -24px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.15);animation:in .9s both,bob 7s ease-in-out infinite}
.gc small{display:block;font-size:11.5px;color:#BBD3C4}.gc b{font-size:22px;font-weight:800}
@keyframes bob{0%,100%{translate:0 0}50%{translate:0 -10px}}
.c1{inset-inline-start:0;top:20px;width:232px;display:flex;align-items:center;gap:12px;animation-delay:.35s,0s}
.c1 svg{width:62px;height:62px;flex:none;transform:rotate(-90deg)}.c1 .t{fill:none;stroke:rgba(255,255,255,.14);stroke-width:7}.c1 .f{fill:none;stroke:url(#gg);stroke-width:7;stroke-linecap:round;stroke-dasharray:0 176;animation:rg 2.2s .9s cubic-bezier(.2,.8,.2,1) forwards}
@keyframes rg{to{stroke-dasharray:118 176}}
.c2{inset-inline-start:256px;top:0;width:220px;animation-delay:.5s,-2.3s}
.bars{display:flex;align-items:flex-end;gap:7px;height:74px;margin-top:10px}.bars i{flex:1;height:var(--h);border-radius:6px 6px 3px 3px;background:linear-gradient(180deg,var(--au2),#2F7D52);transform-origin:bottom;transform:scaleY(0);animation:gr 1s var(--d) cubic-bezier(.2,.8,.2,1) forwards}.bars i:nth-child(6){background:linear-gradient(180deg,#F7E6BC,var(--au))}
@keyframes gr{to{transform:scaleY(1)}}
.c3{inset-inline-start:96px;top:150px;width:250px;display:flex;align-items:center;gap:12px;animation-delay:.65s,-4.6s}
.c3 .pin{width:42px;height:42px;flex:none;border-radius:13px;display:grid;place-items:center;background:linear-gradient(135deg,var(--au),#8A6B33)}.c3 .pin svg{width:22px;height:22px}
.c3 .ok{margin-inline-start:auto;width:26px;height:26px;border-radius:50%;background:rgba(95,192,140,.2);border:1px solid rgba(95,192,140,.6);display:grid;place-items:center;color:var(--g4)}
.c3 .ok svg{width:14px;height:14px;stroke-dasharray:20;stroke-dashoffset:20;animation:ck .6s 1.8s forwards}@keyframes ck{to{stroke-dashoffset:0}}
.line{position:absolute;inset-inline-start:366px;top:150px;width:120px;height:80px;opacity:.8}.line path{fill:none;stroke:var(--au2);stroke-width:2;stroke-linecap:round;stroke-dasharray:200;stroke-dashoffset:200;animation:dr 2.4s 1.2s ease forwards}.line circle{fill:var(--au2);opacity:0;animation:fd .4s 3.4s forwards}
@keyframes dr{to{stroke-dashoffset:0}}@keyframes fd{to{opacity:1}}
.ft{position:relative;display:flex;gap:10px;flex-wrap:wrap;animation:in 1s .8s both}.ft span{display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border-radius:12px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);font-size:13px;color:#D5E6DB}.ft span i{width:6px;height:6px;border-radius:50%;background:var(--au2)}
@keyframes in{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
/* ===== الفورم ===== */
.fs{position:relative;display:grid;place-items:center;padding:40px 24px;background:radial-gradient(700px 420px at 50% -10%,#fff,transparent 70%),var(--bg);overflow:hidden}
.fs:before{content:"";position:absolute;width:420px;height:420px;border-radius:50%;inset-inline-start:-160px;bottom:-200px;background:radial-gradient(circle,rgba(201,169,110,.18),transparent 65%)}
.fs:after{content:"";position:absolute;width:360px;height:360px;border-radius:50%;inset-inline-end:-140px;top:-160px;background:radial-gradient(circle,rgba(47,125,82,.12),transparent 65%)}
form{position:relative;z-index:1;width:100%;max-width:410px;padding:34px 32px 26px;border-radius:26px;background:rgba(255,255,255,.75);border:1px solid #fff;box-shadow:0 30px 70px -38px rgba(11,51,34,.45),0 0 0 1px rgba(22,82,52,.05);backdrop-filter:blur(10px)}
form>*{animation:in .8s both}form>*:nth-child(2){animation-delay:.08s}form>*:nth-child(3){animation-delay:.16s}form>*:nth-child(4){animation-delay:.24s}form>*:nth-child(5){animation-delay:.32s}form>*:nth-child(n+6){animation-delay:.4s}
.av{width:58px;height:58px;border-radius:18px;display:grid;place-items:center;background:linear-gradient(135deg,var(--g1),var(--g3));box-shadow:0 14px 26px -12px rgba(11,51,34,.7);margin-bottom:18px;position:relative}
.av:after{content:"";position:absolute;inset:-5px;border-radius:22px;border:1.5px dashed rgba(201,169,110,.6);animation:sp 14s linear infinite}.av svg{width:26px;height:26px}
.t1{font-size:27px;font-weight:800;color:var(--g1)}.t2{margin-top:6px;color:var(--mut);font-size:14.5px;line-height:1.7}
.fld{margin-top:24px;display:grid;gap:15px}label{display:block;font-size:13px;color:#4A5A51;margin-bottom:7px}
.in{position:relative}.in>svg{position:absolute;inset-inline-start:14px;top:50%;transform:translateY(-50%);width:18px;height:18px;color:#94A39A;pointer-events:none;transition:.2s}
.in input{width:100%;height:52px;padding:0 46px;border:1px solid var(--bd);border-radius:14px;font:inherit;font-size:15.5px;background:#fff;outline:none;transition:.2s;color:var(--ink)}
.in input:focus{border-color:var(--g3);box-shadow:0 0 0 4px rgba(47,125,82,.13)}.in input:focus~svg{color:var(--g3)}
.eye{position:absolute;inset-inline-end:8px;top:50%;transform:translateY(-50%);width:36px;height:36px;border:0;background:none;border-radius:10px;cursor:pointer;color:#94A39A;display:grid;place-items:center}.eye:hover{background:#F1F4F1;color:var(--g2)}
.rw{margin-top:15px;font-size:13.5px;color:#4A5A51}.rw label{display:flex;align-items:center;gap:9px;margin:0;cursor:pointer}.rw input{width:18px;height:18px;accent-color:var(--g2)}
.go{position:relative;overflow:hidden;margin-top:22px;width:100%;height:54px;border:0;border-radius:14px;font:inherit;font-size:16px;font-weight:700;color:#fff;cursor:pointer;background:linear-gradient(135deg,var(--g1),var(--g3));box-shadow:0 16px 32px -14px rgba(11,51,34,.75);display:flex;align-items:center;justify-content:center;gap:10px;transition:transform .2s,box-shadow .2s}
.go:before{content:"";position:absolute;top:0;bottom:0;width:60%;inset-inline-start:-70%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.28),transparent);animation:sw 3.6s 1.5s ease-in-out infinite}@keyframes sw{0%{inset-inline-start:-70%}45%,100%{inset-inline-start:120%}}
.go:hover{transform:translateY(-2px);box-shadow:0 20px 36px -14px rgba(11,51,34,.8)}.go:disabled{opacity:.7;transform:none;cursor:wait}.go svg{width:18px;height:18px}
.sp{width:18px;height:18px;border:2px solid rgba(255,255,255,.4);border-top-color:#fff;border-radius:50%;animation:sp .7s linear infinite;display:none}.go:disabled .sp{display:block}.go:disabled svg{display:none}
.er{min-height:8px;margin-top:12px;font-size:13.5px;color:#B0433A;text-align:center}.er:not(:empty){padding:10px;border-radius:12px;background:#FBEDEB;border:1px solid #F2D2CD;animation:sk .4s}
@keyframes sk{20%,60%{transform:translateX(-6px)}40%,80%{transform:translateX(6px)}}
.sec{margin-top:18px;padding-top:16px;border-top:1px solid var(--bd);display:flex;align-items:center;gap:10px;color:var(--mut);font-size:12.5px}.sec svg{flex:none;width:18px;height:18px;color:var(--au)}
.cp{position:absolute;bottom:18px;inset-inline:0;text-align:center;font-size:11.5px;color:#9AA69F}
@media (max-width:1100px){.scene{transform:scale(.85);transform-origin:right top;height:215px}}
@media (max-width:900px){.w{grid-template-columns:1fr;grid-template-rows:auto 1fr}.br{padding:24px 20px 26px;gap:20px}.hd h1{font-size:29px}.hd p{font-size:14px;margin-top:10px}.kk{margin-bottom:12px}.ft{display:none}.top img{height:42px}.top span{font-size:12.5px}
 .scene{height:132px;transform:none;margin-top:0}.c1{top:0;width:auto;padding:12px 14px}.c1 svg{width:50px;height:50px}.c2{inset-inline-start:auto;inset-inline-end:0;top:6px;width:150px;padding:12px}.bars{height:46px;gap:5px}.c3,.line{display:none}.gc b{font-size:19px}
 .orb{width:520px;inset-inline-start:-40%;top:40%}.fs{padding:22px 16px 60px;place-items:start center}form{padding:26px 20px 22px;border-radius:22px}.t1{font-size:24px}}
@media (prefers-reduced-motion:reduce){*,*:before,*:after{animation-duration:.01s!important;animation-iteration-count:1!important}}
</style></head><body><div class="w">
<section class="br" aria-hidden="false"><i class="blob b1"></i><i class="blob b2"></i><i class="blob b3"></i><i class="grid"></i>
<div class="orb" aria-hidden="true"><svg viewBox="0 0 200 200"><circle class="r" cx="100" cy="100" r="98"/><circle class="r" cx="100" cy="100" r="62"/><circle class="r" cx="100" cy="100" r="30"/>
<g class="spin"><circle class="rd" cx="100" cy="100" r="80"/><circle class="sat" cx="180" cy="100" r="1.6"/><circle class="sat g" cx="20" cy="100" r="1.2"/></g>
<g class="spin2"><circle class="rd" cx="100" cy="100" r="46"/><circle class="sat" cx="100" cy="54" r="1.4"/></g><g class="spin3"><circle class="sat g" cx="100" cy="162" r="1.1"/></g></svg></div>
${[[12, 0], [28, 3.2], [46, 1.4], [64, 5.1], [80, 2.4], [90, 6.6], [36, 7.4], [56, 4.3]].map(([x, d]) => `<i class="pt" style="inset-inline-start:${x}%;bottom:-10px;animation-delay:${d}s"></i>`).join("")}
<div class="top"><img src="/media/reef-logo-w.png" alt="ريف السعودية"><span>برنامج ريف<br>مكتب إدارة المشاريع</span></div>
<div><div class="hd"><div class="kk"><i></i>منصة متابعة المشاريع</div><h1>كل مشاريع <em>برنامج ريف</em><br>في مكان واحد</h1><p>الإنجاز والمالية والزيارات الميدانية والتقارير — لحظة بلحظة.</p></div>
<div class="scene" aria-hidden="true">
<div class="gc c1"><svg viewBox="0 0 70 70"><defs><linearGradient id="gg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F7E6BC"/><stop offset="1" stop-color="#C9A96E"/></linearGradient></defs><circle class="t" cx="35" cy="35" r="28"/><circle class="f" cx="35" cy="35" r="28"/></svg><div><small>الإنجاز العام</small><b>متابعة حيّة</b></div></div>
<div class="gc c2"><small>الإنجاز الأسبوعي</small><div class="bars">${bars}</div></div>
<div class="gc c3"><span class="pin"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg></span><div><small>زيارة ميدانية</small><b style="font-size:16px">تم رفع التقرير</b></div><span class="ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg></span></div>
<svg class="line" viewBox="0 0 120 80"><path d="M4 70 C30 70 34 40 58 42 S88 14 116 8"/><circle cx="116" cy="8" r="4"/></svg>
</div></div>
<div class="ft"><span><i></i>المحفظة والتعاقدات</span><span><i></i>الزيارات والصور</span><span><i></i>تقارير جاهزة للعرض</span></div></section>
<main class="fs"><form id="f" autocomplete="on">
<div class="av"><svg viewBox="0 0 24 24" fill="none" stroke="#EBD29A" stroke-width="2" stroke-linecap="round"><rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.3" fill="#EBD29A"/></svg></div>
<div><div class="t1">أهلاً بك</div><div class="t2">سجّل الدخول للوصول إلى منصة مشاريع ريف.</div></div>
<div class="fld"><div><label for="u">اسم المستخدم</label><div class="in"><input type="text" id="u" name="username" autocomplete="username" dir="ltr" required autofocus><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg></div></div>
<div><label for="p">كلمة المرور</label><div class="in"><input type="password" id="p" name="password" autocomplete="current-password" dir="ltr" required><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg><button type="button" class="eye" id="ey" aria-label="إظهار كلمة المرور"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></button></div></div></div>
<div class="rw"><label><input type="checkbox" id="r" checked>تذكرني على هذا الجهاز لمدة 30 يوماً</label></div>
<button class="go" id="b" type="submit"><span class="sp"></span>دخول إلى المنصة<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><path d="m11 6-6 6 6 6"/></svg></button>
<div class="er" id="e">${msg || ""}</div>
<div class="sec"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/></svg>اتصال آمن — الوصول مقصور على المصرّح لهم</div></form>
<div class="cp">© برنامج ريف — المملكة العربية السعودية</div></main></div>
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
