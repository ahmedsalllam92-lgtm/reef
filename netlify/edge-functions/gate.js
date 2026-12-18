// netlify/edge-functions/gate.js — بوابة المنصة: لا يُفتح شيء من الموقع إلا بعد تسجيل الدخول أو برابط عرض صالح
// المسؤول: كوكي reef_s (جلسة موقّعة تصدرها دالة share عند الدخول باسم المستخدم وكلمة المرور)
// رابط العرض (?s / ?att / ?fv / ?tk): يُتحقق من الرمز على الخادم، ثم يُعطى الزائر كوكي reef_v للملفات والدوال المساعدة
const enc = new TextEncoder();
const PUB = /^\/(fonts\/|favicon|robots\.txt$)/;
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
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Reef PMO · تسجيل الدخول</title>
<style>@font-face{font-family:"Expo Arabic";src:url(/fonts/ExpoArabic-Medium.ttf) format("truetype");font-display:swap}
:root{--g:#1E5B3A;--g2:#2F7D52;--ink:#1d2a23;--mut:#6b7a72;--bd:#dfe7e2;--bg:#f3f6f4}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(1200px 600px at 80% -10%,#dcebe2,transparent),var(--bg);font-family:"Expo Arabic",system-ui,sans-serif;color:var(--ink);padding:16px}
.c{width:100%;max-width:380px;background:#fff;border:1px solid var(--bd);border-radius:18px;padding:30px 26px;box-shadow:0 20px 50px -20px rgba(30,91,58,.35)}
.lg{display:flex;align-items:center;gap:10px;margin-bottom:22px}.lg i{width:40px;height:40px;border-radius:12px;background:linear-gradient(135deg,var(--g),var(--g2));display:grid;place-items:center}
.lg b{font-size:19px}.lg small{display:block;color:var(--mut);font-size:12px;font-weight:400}
label{display:block;font-size:13px;color:var(--mut);margin:14px 0 6px}input[type=text],input[type=password]{width:100%;padding:12px 14px;border:1px solid var(--bd);border-radius:11px;font:inherit;font-size:15px;background:#fafcfb;outline:none;direction:ltr;text-align:right}
input:focus{border-color:var(--g2);box-shadow:0 0 0 3px rgba(47,125,82,.15);background:#fff}.rm{display:flex;align-items:center;gap:8px;margin-top:14px;font-size:13px;color:var(--mut)}
button{margin-top:20px;width:100%;padding:13px;border:0;border-radius:11px;background:var(--g);color:#fff;font:inherit;font-size:15px;cursor:pointer}button:disabled{opacity:.6}
.er{min-height:20px;margin-top:12px;color:#b0433a;font-size:13px;text-align:center}.ft{margin-top:18px;text-align:center;color:var(--mut);font-size:11.5px}</style></head>
<body><form class="c" id="f" autocomplete="on"><div class="lg"><i><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></i><div><b>Reef PMO</b><small>منصة إدارة المشاريع — دخول المسؤول</small></div></div>
<label for="u">اسم المستخدم</label><input type="text" id="u" name="username" autocomplete="username" required autofocus>
<label for="p">كلمة المرور</label><input type="password" id="p" name="password" autocomplete="current-password" required>
<label class="rm"><input type="checkbox" id="r" checked> تذكرني على هذا الجهاز (30 يوماً)</label>
<button id="b" type="submit">دخول</button><div class="er" id="e">${msg || ""}</div><div class="ft">الوصول مقصور على المصرّح لهم</div></form>
<script>document.getElementById("f").onsubmit=function(ev){ev.preventDefault();var b=document.getElementById("b"),e=document.getElementById("e");b.disabled=true;e.textContent="";
fetch("/.netlify/functions/share",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"login",u:document.getElementById("u").value,p:document.getElementById("p").value,remember:document.getElementById("r").checked}),cache:"no-store"})
.then(function(r){return r.json()}).then(function(j){if(j&&j.ok){try{localStorage.setItem("reef_share_key",j.key)}catch(x){}location.replace("/")}else{e.textContent=(j&&j.error)||"تعذّر الدخول";b.disabled=false}})
.catch(function(){e.textContent="تعذّر الاتصال بالخادم";b.disabled=false})};</script></body></html>`;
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
