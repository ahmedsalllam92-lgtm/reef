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
  const pts = [[6, 0], [14, 3.2], [24, 1.4], [33, 5.1], [44, 2.4], [56, 6.6], [66, 7.4], [74, 4.3], [83, 0.8], [92, 3.8]].map(([x, d]) => `<i class="pt" style="left:${x}%;animation-delay:${d}s"></i>`).join("");
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#0B3322"><title>محفظة إدارة المشاريع · تسجيل الدخول</title>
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
.stage{position:relative;width:100%;max-width:368px}
/* ===== الفورم ===== */
form{position:relative;z-index:1;width:100%;padding:24px 22px 18px;border-radius:22px;color:#fff;background:linear-gradient(160deg,rgba(14,58,38,.36),rgba(6,28,18,.28));border:1px solid rgba(255,255,255,.12);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);box-shadow:0 30px 70px -34px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.08);animation:in .9s .2s both}
form:before{content:"";position:absolute;inset-inline:40px;top:-1px;height:2px;border-radius:2px;background:linear-gradient(90deg,transparent,rgba(235,210,154,.55),transparent)}
.hd{display:flex;align-items:center;gap:14px}
.av{width:44px;height:44px;flex:none;border-radius:14px;display:grid;place-items:center;background:rgba(255,255,255,.06);border:1px solid rgba(235,210,154,.22);position:relative}
.av:after{content:"";position:absolute;inset:-5px;border-radius:18px;border:1px dashed rgba(235,210,154,.3);animation:sp 14s linear infinite}.av svg{width:20px;height:20px}
.t1{font-size:20px;font-weight:800;color:#fff;line-height:1.3}.t2{margin-top:1px;color:#A9C2B3;font-size:12.5px}
.fld{margin-top:18px;display:grid;gap:12px}label{display:block;font-size:12.5px;color:#C3D8CB;margin-bottom:6px}
.in{position:relative}.in>svg{position:absolute;inset-inline-start:13px;top:50%;transform:translateY(-50%);width:17px;height:17px;color:#8FB09E;pointer-events:none;transition:.2s}
.in input{width:100%;height:46px;padding:0 42px 0 52px;border:1px solid rgba(255,255,255,.12);border-radius:12px;font:inherit;font-size:14.5px;background:rgba(255,255,255,.05);outline:none;transition:.2s;color:#fff;caret-color:var(--au2)}
.in input:focus{border-color:rgba(235,210,154,.45);background:rgba(255,255,255,.08);box-shadow:0 0 0 3px rgba(235,210,154,.08)}.in input:focus~svg{color:var(--au2)}
.in input:-webkit-autofill{-webkit-text-fill-color:#fff;-webkit-box-shadow:0 0 0 40px #163F2B inset;caret-color:#fff}
.eye{position:absolute;inset-inline-end:6px;top:50%;transform:translateY(-50%);width:34px;height:34px;border:0;background:transparent;border-radius:9px;cursor:pointer;color:#CFE2D6;display:grid;place-items:center;transition:.2s}.eye:hover,.eye.on{background:rgba(255,255,255,.08);color:var(--au2)}
.eye svg{width:18px;height:18px}.eye .x{display:none}.eye.on .o{display:none}.eye.on .x{display:block}
.rm{margin-top:12px;font-size:12.5px;color:#BFD3C6}.rm label{display:flex;align-items:center;gap:9px;margin:0;cursor:pointer}.rm input{width:16px;height:16px;accent-color:#B9A174}
.go{position:relative;overflow:hidden;margin-top:18px;width:100%;height:46px;border:1px solid rgba(235,210,154,.35);border-radius:12px;font:inherit;font-size:14.5px;font-weight:700;color:#F3E6C6;cursor:pointer;background:linear-gradient(135deg,rgba(201,169,110,.32),rgba(201,169,110,.16));box-shadow:none;display:flex;align-items:center;justify-content:center;gap:10px;transition:transform .2s,box-shadow .2s}
.go:before{content:"";position:absolute;top:0;bottom:0;width:60%;left:-70%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.14),transparent);animation:sw 3.6s 1.5s ease-in-out infinite}@keyframes sw{0%{left:-70%}45%,100%{left:120%}}
.go:hover{transform:translateY(-1px);background:linear-gradient(135deg,rgba(201,169,110,.42),rgba(201,169,110,.24))}.go:disabled{opacity:.7;transform:none;cursor:wait}.go svg{width:16px;height:16px}
.sp{width:18px;height:18px;border:2px solid rgba(243,230,198,.3);border-top-color:#F3E6C6;border-radius:50%;animation:sp .7s linear infinite;display:none}.go:disabled .sp{display:block}.go:disabled svg{display:none}
.er{min-height:4px;margin-top:10px;font-size:12.5px;color:#FFD3CC;text-align:center}.er:not(:empty){padding:10px;border-radius:12px;background:rgba(176,67,58,.28);border:1px solid rgba(255,140,125,.35);animation:sk .4s}
@keyframes sk{20%,60%{transform:translateX(-6px)}40%,80%{transform:translateX(6px)}}
.sec{margin-top:12px;padding-top:12px;border-top:1px solid rgba(255,255,255,.08);display:flex;align-items:center;justify-content:center;gap:7px;color:#93AE9F;font-size:11.5px}.sec svg{flex:none;width:15px;height:15px;color:rgba(235,210,154,.7)}
.cp{position:absolute;bottom:18px;inset-inline:0;text-align:center;font-size:12px;color:rgba(214,230,220,.6)}
@keyframes in{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
@media (max-width:560px){.wrap{padding-top:30px;gap:22px}.brand img{height:48px}.stage{max-width:340px}form{padding:22px 18px 16px}.orb{width:900px}}
@media (prefers-reduced-motion:reduce){*,*:before,*:after{animation-duration:.01s!important;animation-iteration-count:1!important}}
</style></head><body>
<div class="bg" aria-hidden="true"><i class="blob b1"></i><i class="blob b2"></i><i class="blob b3"></i><i class="blob b4"></i><i class="grid"></i>
<div class="orb"><svg viewBox="0 0 200 200"><circle class="r" cx="100" cy="100" r="98"/><circle class="r" cx="100" cy="100" r="58"/>
<g class="spin"><circle class="rd" cx="100" cy="100" r="80"/><circle class="sat" cx="180" cy="100" r="1.1"/><circle class="sat g" cx="20" cy="100" r=".9"/><circle class="sat" cx="100" cy="20" r=".7"/></g>
<g class="spin2"><circle class="rd" cx="100" cy="100" r="68"/><circle class="sat" cx="100" cy="32" r="1"/><circle class="sat g" cx="100" cy="168" r=".8"/></g><g class="spin3"><circle class="sat" cx="190" cy="100" r=".8"/></g></svg></div>${pts}</div>
<div class="wrap">
<div class="brand"><img src="/media/reef-logo-w.png" alt="ريف السعودية"><span class="kk"><i></i>محفظة إدارة المشاريع</span></div>
<div class="stage">
<form id="f" autocomplete="on">
<div class="hd"><div class="av"><svg viewBox="0 0 24 24" fill="none" stroke="#EBD29A" stroke-width="2" stroke-linecap="round"><rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.3" fill="#EBD29A"/></svg></div><div><div class="t1">تسجيل الدخول</div><div class="t2">أهلاً بك في محفظة إدارة المشاريع</div></div></div>
<div class="fld"><div><label for="u">اسم المستخدم</label><div class="in"><input type="text" id="u" name="username" autocomplete="username" dir="ltr" required autofocus><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg></div></div>
<div><label for="p">كلمة المرور</label><div class="in"><input type="password" id="p" name="password" autocomplete="current-password" dir="ltr" required><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg><button type="button" class="eye" id="ey" aria-label="إظهار كلمة المرور" title="إظهار كلمة المرور"><svg class="o" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg><svg class="x" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg></button></div></div></div>
<div class="rm"><label><input type="checkbox" id="r" checked>تذكرني على هذا الجهاز لمدة 30 يوماً</label></div>
<button class="go" id="b" type="submit"><span class="sp"></span>دخول إلى المنصة<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><path d="m11 6-6 6 6 6"/></svg></button>
<div class="er" id="e">${msg || ""}</div>
<div class="sec"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/></svg>اتصال آمن — الوصول مقصور على المصرّح لهم</div></form>
</div>
<div class="cp">© برنامج ريف — المملكة العربية السعودية</div></div>
<script>(function(){var p=document.getElementById("p");var ey=document.getElementById("ey");ey.onclick=function(){var sh=p.type==="password";p.type=sh?"text":"password";ey.classList.toggle("on",sh);ey.title=ey.ariaLabel=sh?"إخفاء كلمة المرور":"إظهار كلمة المرور";p.focus()};
document.getElementById("f").onsubmit=function(ev){ev.preventDefault();var b=document.getElementById("b"),e=document.getElementById("e");b.disabled=true;e.textContent="";
fetch("/.netlify/functions/share",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"login",u:document.getElementById("u").value,p:p.value,remember:document.getElementById("r").checked}),cache:"no-store"})
.then(function(r){return r.json()}).then(function(j){if(j&&j.ok){try{localStorage.setItem("reef_share_key",j.key)}catch(x){}location.replace("/")}else{e.textContent=(j&&j.error)||"تعذّر الدخول";b.disabled=false}})
.catch(function(){e.textContent="تعذّر الاتصال بالخادم";b.disabled=false})}})();</script></body></html>`;
}
const HTML_H = { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow", "x-frame-options": "SAMEORIGIN", "referrer-policy": "same-origin" };
/* الصفحة كبيرة: يحتفظ متصفح المستخدم بنسخته ويسأل الخادم في كل مرة (no-cache)؛ بعد التحقق من الدخول أو الرابط تُعاد 304 إن لم يتغير شيء.
   TAG_V يُرفع عند تغيير strip() لأن الناتج يتغير دون تغير الملف الأصلي */
const TAG_V = "1";
const tagOf = (et, cls) => { const c = String(et || "").replace(/^W\//, "").replace(/"/g, "").replace(/-(ssl|df|gzip|br|zstd)\b/g, ""); return /^[A-Za-z0-9]{8,}$/.test(c) ? "r" + TAG_V + cls + c : ""; };
const plain = (request) => { const h = new Headers(request.headers); h.delete("if-none-match"); h.delete("if-modified-since"); return new Request(request.url, { method: request.method, headers: h }); };
async function page(request, context, cls, cook) {
  const r = await context.next(plain(request)), h = new Headers(r.headers), tag = r.status === 200 ? tagOf(r.headers.get("etag"), cls) : "";
  h.set("x-robots-tag", "noindex, nofollow"); h.delete("content-length"); h.delete("etag"); h.delete("last-modified"); h.delete("age"); h.delete("expires");
  h.set("cache-control", tag ? "private, no-cache" : "no-store"); h.set("netlify-cdn-cache-control", "no-store");
  if (tag) h.set("etag", 'W/"' + tag + '"');
  if (cook) h.append("set-cookie", cook);
  if (tag && String(request.headers.get("if-none-match") || "").includes(tag)) {
    try { if (r.body) await r.body.cancel(); } catch (e) {}
    h.delete("content-type"); h.delete("content-encoding"); return new Response(null, { status: 304, headers: h });
  }
  return new Response(cls === "l" ? strip(await r.text()) : r.body, { status: r.status, headers: h });
}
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
    return page(request, context, "f", "");
  }
  let g = null;
  if (/^[A-Za-z0-9_-]{16,64}$/.test(tok)) { try { const r = await fetch(new URL("/.netlify/functions/share", url), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "gate", p: pk, token: tok }) }); g = await r.json(); } catch (e) { g = null; } }
  if (!g || !g.ok) return new Response(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>رابط غير صالح</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;background:#f3f6f4;color:#1d2a23;text-align:center;padding:16px}.c{background:#fff;border:1px solid #dfe7e2;border-radius:16px;padding:28px 24px;max-width:360px}a{color:#1E5B3A}</style></head><body><div class="c"><h3>الرابط غير صالح أو انتهت صلاحيته</h3><p style="color:#6b7a72;font-size:14px">اطلب رابطاً جديداً من مسؤول المنصة.</p></div></body></html>`, { status: 404, headers: HTML_H });
  const v = await sign("v", 12 * 36e5, { t: tok, p: pk, f: g.full ? 1 : 0 });
  return page(request, context, admin || pk === "s" || pk === "fv" ? "f" : "l", v ? "reef_v=" + v + "; Path=/; Max-Age=43200; HttpOnly; Secure; SameSite=Lax" : "");
};
export const config = { path: "/*", excludedPath: ["/.netlify/*"] };
