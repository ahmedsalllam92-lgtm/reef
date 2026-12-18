// netlify/lib/auth.cjs — جلسات الدخول وتحقق الصلاحيات (مشترك بين الدوال)
// الجلسة: payload.base64url + "." + HMAC-SHA256("reef:"+payload) بمفتاح SHARE_ADMIN_KEY — تتحقق منها أيضاً دالة الحافة (edge) بنفس الصيغة
const crypto = require("node:crypto");
const SEC = () => String(process.env.SHARE_ADMIN_KEY || "");
function safeEq(a, b) { a = Buffer.from(String(a || "")); b = Buffer.from(String(b || "")); return a.length === b.length && crypto.timingSafeEqual(a, b); }
function sign(kind, ttlMs, extra) { const s = SEC(); if (!s) return "";
  const p = Buffer.from(JSON.stringify(Object.assign({ k: kind, e: Date.now() + ttlMs }, extra || {}))).toString("base64url");
  return p + "." + crypto.createHmac("sha256", s).update("reef:" + p).digest("base64url"); }
function verify(tok, kind) { const s = SEC(); tok = String(tok || ""); const i = tok.indexOf("."); if (!s || i < 10 || tok.length > 600) return null;
  const p = tok.slice(0, i), h = tok.slice(i + 1), x = crypto.createHmac("sha256", s).update("reef:" + p).digest("base64url");
  if (!safeEq(h, x)) return null; let o; try { o = JSON.parse(Buffer.from(p, "base64url").toString("utf8")); } catch (e) { return null; }
  return (o && o.k === kind && o.e > Date.now()) ? o : null; }
function cookie(hdr, name) { const m = String(hdr || "").match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)")); return m ? decodeURIComponent(m[1]) : ""; }
function hget(h, n) { if (!h) return ""; if (typeof h.get === "function") return h.get(n) || ""; return h[n] || h[n.toLowerCase()] || ""; }
/* المسؤول: مفتاح الإدارة نفسه، أو جلسة دخول صالحة (في الطلب أو في الكوكي) */
function isAdmin(key, headers) { const s = SEC(); if (!s) return false; key = String(key || hget(headers, "x-reef-key") || "");
  if (key && (safeEq(key, s) || verify(key, "a"))) return true; const c = cookie(hget(headers, "cookie"), "reef_s"); return !!(c && verify(c, "a")); }
/* زائر رابط عرض صالح (تضعه دالة الحافة عند فتح الرابط): { t: الرمز, f: 1 للرابط الكامل } */
function viewer(headers) { const c = cookie(hget(headers, "cookie"), "reef_v"); return c ? verify(c, "v") : null; }
/* للدوال المساعدة (الذكاء الاصطناعي والصور): المسؤول أو صاحب رابط عرض صالح فقط — لا أحد من خارج المنصة */
function canUse(headers, key) { return isAdmin(key, headers) || !!viewer(headers); }
/* تعديل الصور السحابية (حذف/وسوم): المسؤول أو رابط «المنصة كاملة» فقط */
function canEdit(headers, key) { if (isAdmin(key, headers)) return true; const v = viewer(headers); return !!(v && v.f); }
const DENY = { statusCode: 403, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }, body: JSON.stringify({ ok: false, error: "غير مصرح — سجّل الدخول أولاً" }) };
module.exports = { sign, verify, isAdmin, viewer, canUse, canEdit, cookie, safeEq, DENY };
