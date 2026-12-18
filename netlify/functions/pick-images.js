// netlify/functions/pick-images.js
// تحديد صور التقارير: يضيف/يزيل وسم "pick" للصور عبر Cloudinary Admin API
// المفاتيح: CLOUDINARY_API_KEY , CLOUDINARY_API_SECRET (سرّية على الخادم)
const crypto = require("crypto");
const CLOUD_NAME = "exm0p8kg";
const PICK_TAG = "reef_pick";
function _json(code,obj){ return { statusCode:code, headers:{"content-type":"application/json"}, body:JSON.stringify(obj) }; }
function sign(params, secret){
  var keys=Object.keys(params).filter(function(k){return params[k]!=null && params[k]!=="";}).sort();
  var str=keys.map(function(k){return k+"="+params[k];}).join("&");
  return crypto.createHash("sha1").update(str+secret).digest("hex");
}
async function tagCall(action, publicIds, tag, KEY, SECRET){
  // action: "add" or "remove"
  var ts=Math.floor(Date.now()/1000);
  var params={ public_ids:publicIds.join(","), tag:tag, timestamp:ts, command:action };
  var signature=sign({command:action, public_ids:publicIds.join(","), tag:tag, timestamp:ts}, SECRET);
  var body=new URLSearchParams(); body.append("public_ids",publicIds.join(",")); body.append("tag",tag); body.append("command",action); body.append("timestamp",ts); body.append("api_key",KEY); body.append("signature",signature);
  var r=await fetch("https://api.cloudinary.com/v1_1/"+CLOUD_NAME+"/image/tags",{method:"POST",body:body});
  return r.json();
}
// يكتب ترتيب الاختيار في بيانات الصورة (context: rpick=1..4 ، 0 = غير مختارة) — صورة واحدة لكل طلب
// (قائمة الصور العامة تُرجع الـ context لكنها لا تُرجع الوسوم، فالاختيار يُقرأ منه مباشرة)
async function ctxCall(pid, val, KEY, SECRET){
  var ts=Math.floor(Date.now()/1000);
  var p={ command:"add", context:"rpick="+val, public_ids:pid, timestamp:ts };
  var body=new URLSearchParams(); Object.keys(p).forEach(function(k){ body.append(k,p[k]); });
  body.append("api_key",KEY); body.append("signature",sign(p,SECRET));
  var r=await fetch("https://api.cloudinary.com/v1_1/"+CLOUD_NAME+"/image/context",{method:"POST",body:body});
  var j=await r.json().catch(function(){ return {}; });
  if(!r.ok||j.error) throw new Error((j.error&&j.error.message)||("Cloudinary "+r.status));
  return j;
}
async function inBatches(list, n, fn){ for(var i=0;i<list.length;i+=n){ await Promise.all(list.slice(i,i+n).map(fn)); } }
function okId(id){ return typeof id==="string" && id.length>0 && id.length<300 && !/[\s,]/.test(id); }
const AUTH = require("../lib/auth.cjs");
exports.handler = async function(event){
  if (event.httpMethod !== "OPTIONS" && !AUTH.canEdit(event.headers || {})) return AUTH.DENY;
  const KEY=process.env.CLOUDINARY_API_KEY, SECRET=process.env.CLOUDINARY_API_SECRET;
  if(event.httpMethod!=="POST") return _json(405,{error:"POST only"});
  if(!KEY||!SECRET) return _json(500,{error:"مفاتيح Cloudinary غير مضبوطة في Netlify"});
  var data; try{ data=JSON.parse(event.body||"{}"); }catch(e){ return _json(400,{error:"طلب غير صالح"}); }
  var projTag=data.projTag; // وسم المشروع reef_xxx
  var picked=(Array.isArray(data.picked)?data.picked:[]).filter(okId).slice(0,4);   // public_ids المختارة بالترتيب
  var clear=(Array.isArray(data.clear)?data.clear:[]).filter(okId).filter(function(x){ return picked.indexOf(x)<0; }).slice(0,300); // كانت مختارة وأُلغيت
  if(!projTag) return _json(400,{error:"وسم المشروع مفقود"});
  try{
    await inBatches(clear, 8, function(id){ return ctxCall(id, 0, KEY, SECRET); });
    await inBatches(picked.map(function(id,i){ return [id,i+1]; }), 4, function(x){ return ctxCall(x[0], x[1], KEY, SECRET); });
    // وسم قديم: يُزال عن الصور التي أُلغي اختيارها حتى لا يتعارض (لا يُعتمد عليه في القراءة)
    var pickTag=projTag+"_pick";
    await inBatches(clear, 8, function(id){ return tagCall("remove",[id],pickTag,KEY,SECRET).catch(function(){}); });
    return _json(200,{ ok:true, picked:picked.length });
  }catch(err){ return _json(500,{error:String(err&&err.message||err)}); }
};
