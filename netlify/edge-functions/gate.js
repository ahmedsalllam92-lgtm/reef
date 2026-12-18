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
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#0E3B27"><title>برنامج ريف · تسجيل الدخول</title>
<style>@font-face{font-family:"Expo Arabic";src:url(/fonts/ExpoArabic-Medium.ttf) format("truetype");font-display:swap}
:root{--g0:#0A2E1E;--g1:#0E3B27;--g2:#1E5B3A;--g3:#2F7D52;--au:#C9A96E;--au2:#E3C98E;--ink:#18261E;--mut:#6B7A72;--bd:#E2E6DF;--bg:#F6F3EC}
*{box-sizing:border-box;margin:0}html,body{height:100%}body{font-family:"Expo Arabic",system-ui,sans-serif;color:var(--ink);background:var(--bg);-webkit-font-smoothing:antialiased}
.w{min-height:100%;display:grid;grid-template-columns:minmax(0,1.08fr) minmax(0,1fr)}
.br{position:relative;overflow:hidden;color:#fff;padding:44px 52px;display:flex;flex-direction:column;justify-content:space-between;background:radial-gradient(900px 520px at 85% 0%,#2A6E49 0%,transparent 60%),radial-gradient(700px 600px at 0% 100%,#123F2A,transparent 70%),linear-gradient(160deg,var(--g2),var(--g1) 55%,var(--g0))}
.br:before{content:"";position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.09) 1px,transparent 1.3px);background-size:22px 22px;mask-image:linear-gradient(180deg,#000,transparent 85%);-webkit-mask-image:linear-gradient(180deg,#000,transparent 85%)}
.br:after{content:"";position:absolute;inset-inline:0;bottom:0;height:5px;background:linear-gradient(90deg,var(--au),var(--au2),var(--au))}
.orn{position:absolute;width:620px;height:620px;inset-inline-end:-210px;bottom:-230px;opacity:.5;pointer-events:none}.orn circle{fill:none;stroke:rgba(227,201,142,.28);stroke-width:.6}
.orn2{position:absolute;width:260px;height:260px;inset-inline-start:-90px;top:-90px;opacity:.45}.orn2 circle{fill:none;stroke:rgba(255,255,255,.18);stroke-width:.8}
.lg{position:relative;display:flex;align-items:center;gap:18px}.lg img{height:58px;width:auto}.lg span{border-inline-start:1px solid rgba(255,255,255,.28);padding-inline-start:18px;font-size:14px;line-height:1.6;color:#DCEAE1}
.hd{position:relative;max-width:520px}.kk{display:inline-flex;align-items:center;gap:8px;padding:7px 14px;border-radius:999px;background:rgba(227,201,142,.14);border:1px solid rgba(227,201,142,.35);color:var(--au2);font-size:13px;margin-bottom:22px}
.kk i{width:7px;height:7px;border-radius:50%;background:var(--au2);box-shadow:0 0 0 4px rgba(227,201,142,.2)}
.hd h1{font-size:44px;line-height:1.25;font-weight:800;letter-spacing:-.3px}.hd h1 em{font-style:normal;background:linear-gradient(90deg,var(--au2),var(--au));-webkit-background-clip:text;background-clip:text;color:transparent}
.hd p{margin-top:16px;font-size:16px;line-height:1.9;color:#C9DDD1;max-width:440px}
.ft{position:relative;display:flex;gap:26px;flex-wrap:wrap}.ft div b{display:block;font-size:22px;color:#fff}.ft div span{font-size:12.5px;color:#A9C4B4}
.fs{display:grid;place-items:center;padding:40px 24px;background:radial-gradient(600px 400px at 50% 0%,#fff,transparent 70%),var(--bg)}
form{width:100%;max-width:400px}.fl{display:none}
.t1{font-size:28px;font-weight:800;color:var(--g1)}.t2{margin-top:8px;color:var(--mut);font-size:14.5px;line-height:1.7}
.fld{margin-top:26px;display:grid;gap:16px}label{display:block;font-size:13px;color:#4A5A51;margin-bottom:7px}
.in{position:relative}.in svg{position:absolute;inset-inline-start:14px;top:50%;transform:translateY(-50%);width:18px;height:18px;color:#94A39A;pointer-events:none}
.in input{width:100%;height:52px;padding:0 46px 0 46px;border:1px solid var(--bd);border-radius:14px;font:inherit;font-size:15.5px;background:#fff;outline:none;transition:.2s;color:var(--ink)}
.in input:focus{border-color:var(--g3);box-shadow:0 0 0 4px rgba(47,125,82,.12)}.in input:focus+svg{color:var(--g3)}
.eye{position:absolute;inset-inline-end:8px;top:50%;transform:translateY(-50%);width:36px;height:36px;border:0;background:none;border-radius:10px;cursor:pointer;color:#94A39A;display:grid;place-items:center}.eye:hover{background:#F1F4F1;color:var(--g2)}.eye svg{position:static;transform:none}
.rw{display:flex;align-items:center;justify-content:space-between;margin-top:16px;font-size:13.5px;color:#4A5A51}.rw label{display:flex;align-items:center;gap:9px;margin:0;cursor:pointer}
.rw input{width:18px;height:18px;accent-color:var(--g2)}
.go{margin-top:24px;width:100%;height:54px;border:0;border-radius:14px;font:inherit;font-size:16px;font-weight:700;color:#fff;cursor:pointer;background:linear-gradient(135deg,var(--g1),var(--g3));box-shadow:0 14px 30px -14px rgba(14,59,39,.7);display:flex;align-items:center;justify-content:center;gap:10px;transition:.2s}
.go:hover{transform:translateY(-1px);box-shadow:0 18px 34px -14px rgba(14,59,39,.75)}.go:disabled{opacity:.65;transform:none;cursor:wait}.go svg{width:18px;height:18px}
.sp{width:18px;height:18px;border:2px solid rgba(255,255,255,.4);border-top-color:#fff;border-radius:50%;animation:r .7s linear infinite;display:none}.go:disabled .sp{display:block}.go:disabled svg{display:none}@keyframes r{to{transform:rotate(360deg)}}
.er{min-height:22px;margin-top:14px;font-size:13.5px;color:#B0433A;text-align:center}.er:not(:empty){padding:10px;border-radius:12px;background:#FBEDEB;border:1px solid #F2D2CD}
.sec{margin-top:26px;padding-top:18px;border-top:1px solid var(--bd);display:flex;align-items:center;gap:10px;color:var(--mut);font-size:12.5px}.sec svg{flex:none;width:18px;height:18px;color:var(--au)}
.cp{margin-top:18px;text-align:center;font-size:11.5px;color:#9AA69F}
@media (max-width:900px){.w{grid-template-columns:1fr;grid-template-rows:auto 1fr}.br{padding:26px 22px 30px;gap:26px}.hd h1{font-size:28px}.hd p{font-size:14px;margin-top:10px}.kk{margin-bottom:14px}.ft{display:none}.lg img{height:44px}.lg span{font-size:12.5px}.orn{width:380px;height:380px;bottom:-200px;inset-inline-end:-150px}.fs{padding:30px 18px 40px;place-items:start center}.t1{font-size:24px}}
</style></head><body><div class="w">
<section class="br"><svg class="orn2" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="96"/><circle cx="100" cy="100" r="70"/><circle cx="100" cy="100" r="44"/></svg><svg class="orn" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="98"/><circle cx="100" cy="100" r="80"/><circle cx="100" cy="100" r="62"/><circle cx="100" cy="100" r="44"/><circle cx="100" cy="100" r="26"/></svg>
<div class="lg"><img src="/media/reef-logo-w.png" alt="ريف السعودية"><span>برنامج ريف<br>مكتب إدارة المشاريع</span></div>
<div class="hd"><div class="kk"><i></i>منصة متابعة المشاريع</div><h1>كل مشاريع <em>برنامج ريف</em><br>في مكان واحد</h1><p>متابعة الإنجاز والمالية والزيارات الميدانية والتقارير لحظة بلحظة، لفريق مكتب إدارة المشاريع.</p></div>
<div class="ft"><div><b>المحفظة</b><span>مشاريع وتعاقدات</span></div><div><b>الميدان</b><span>زيارات وصور</span></div><div><b>التقارير</b><span>جاهزة للعرض</span></div></div></section>
<main class="fs"><form id="f" autocomplete="on">
<div class="t1">تسجيل الدخول</div><div class="t2">أدخل اسم المستخدم وكلمة المرور للوصول إلى المنصة.</div>
<div class="fld"><div><label for="u">اسم المستخدم</label><div class="in"><input type="text" id="u" name="username" autocomplete="username" dir="ltr" required autofocus><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg></div></div>
<div><label for="p">كلمة المرور</label><div class="in"><input type="password" id="p" name="password" autocomplete="current-password" dir="ltr" required><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg><button type="button" class="eye" id="ey" aria-label="إظهار كلمة المرور"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></button></div></div></div>
<div class="rw"><label><input type="checkbox" id="r" checked>تذكرني على هذا الجهاز لمدة 30 يوماً</label></div>
<button class="go" id="b" type="submit"><span class="sp"></span>دخول إلى المنصة<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><path d="m11 6-6 6 6 6"/></svg></button>
<div class="er" id="e">${msg || ""}</div>
<div class="sec"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/></svg>اتصال آمن — الوصول مقصور على المصرّح لهم من فريق البرنامج</div>
<div class="cp">© برنامج ريف — المملكة العربية السعودية</div></form></main></div>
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
