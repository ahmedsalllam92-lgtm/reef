/* مكتبة البنود — النافذة الفرعية «طريقة الاختبار»: مجسم متحرك للاختبار بجانب الشرح بالتفصيل.
   open({w,E,test,sys,step,ids,host,ic,H,lay,gd,back}) — back يعيد المحرك إلى النظام الأصلي. */
(function(){ "use strict"; var A=null;
function open(o){ if(A) shut(true); var w=o.w, H=o.H, ic=o.ic, TM=window.L3TM, t=o.test, st=0, id=null, M=null, els=[], ended=false, lab=true, v=new o.E.T.Vector3(), last=document.activeElement, tm=0;
  var R=document.createElement("div"); R.id="l3TW"; R.className="l3x l3m"; R.setAttribute("role","dialog"); R.setAttribute("aria-modal","true"); R.setAttribute("aria-label","طريقة الاختبار: "+t.n); R.dir="rtl";
  R.innerHTML='<div class="l3mw"><header><span>'+ic("flask")+'</span><div><small>طريقة الاختبار · '+H(o.sys)+'، '+H(o.step)+'</small><h2>'+H(t.n)+'</h2></div><button data-a="x" title="إغلاق" aria-label="إغلاق طريقة الاختبار">'+ic("x")+'</button></header>'
   +'<div class="l3mg"><div class="l3st"><div class="l3cv"></div><div class="l3lb"></div><div class="l3mc" aria-live="polite"></div><button class="l3b l3mt" data-a="lab" aria-pressed="true" title="أسماء الأجزاء">'+ic("tag")+'<em>الأسماء</em></button><div class="l3ct"><button data-a="prev" title="الخطوة السابقة" aria-label="الخطوة السابقة">'+ic("r")+'</button><button data-a="play" class="pl"></button><button data-a="next" title="الخطوة التالية" aria-label="الخطوة التالية">'+ic("l")+'</button><input type="range" min="0" max="1000" value="0" aria-label="موضع العرض داخل الخطوة"></div></div><div class="l3mi"></div></div></div>';
  var q=function(s){ return R.querySelector(s); }, K=q(".l3cv"), LB=q(".l3lb"), I=q(".l3mi"), sl=q("input"), ov=document.body.style.overflow;
  o.host.appendChild(R); document.body.style.overflow="hidden"; w.attach(K); w.speed=1; q('[data-a="x"]').focus({preventScroll:true});
  function btn(){ var b=q('[data-a="play"]'), n=w.play?"pause":ended?"re":"play", l=w.play?"إيقاف مؤقت":ended?"إعادة من البداية":"تشغيل"; if(b.dataset.n!==n){ b.dataset.n=n; b.innerHTML=ic(n); b.title=l; b.setAttribute("aria-label",l); } q('[data-a="prev"]').disabled=!st; q('[data-a="next"]').disabled=st===M.s.length-1; }
  function info(){ I.innerHTML='<section class="l3ma"><h3>معيار القبول'+(t.g?o.gd:"")+'</h3><p>'+H(t.a)+'</p></section>'
     +(o.ids.length>1?'<div class="l3mp" role="group" aria-label="الاختبارات المطلوبة هنا">'+o.ids.map(function(k){ return '<button data-p="'+k+'" aria-pressed="'+(k===id)+'">'+H(TM.M[k].n)+'</button>'; }).join("")+'</div>':"")
     +'<h3>'+H(M.n)+'</h3><p>'+H(M.g)+'</p><p class="l3mn"><b>التوقيت:</b> '+H(t.w)+(t.h?'<em>'+ic("stop")+'نقطة توقف، لا يُستكمل العمل قبل نجاح الاختبار</em>':"")+'</p>'
     +'<h3>خطوات الاختبار</h3><ol class="l3ms">'+M.s.map(function(s,i){ return '<li><button data-s="'+i+'"><i>'+(i+1)+'</i><span><b>'+H(s[0])+'</b>'+H(s[1])+'</span></button></li>'; }).join("")+'</ol>'
     +'<h3>الأدوات المطلوبة</h3><ul class="l3mo">'+M.t.map(function(x){ return '<li>'+H(x)+'</li>'; }).join("")+'</ul>'
     +'<h3>تنبيهات، وما يلزم عند عدم المطابقة</h3><ul class="l3mx">'+M.x.map(function(x){ return '<li>'+H(x)+'</li>'; }).join("")+'</ul>'
     +'<p class="l3ds">الأرقام الظاهرة على الأجهزة واللوحات أمثلة للشرح. المرجع هو مواصفات المشروع وإصدار المواصفة المعتمد فيه'+(t.g?'، ومعيار القبول هنا قيمة شائعة تُستخدم للاسترشاد إذا لم تحدد المواصفات غيرها':"")+'.</p>'; I.scrollTop=0; }
  function go(i,snap){ clearTimeout(tm); st=i; ended=false; w.go(i,0,snap); w.play=true; q(".l3mc").innerHTML='<i>'+(i+1)+' / '+M.s.length+'</i>'+H(M.s[i][0]);
    LB.innerHTML=""; els=(w.S.lb[i]||[]).map(function(l){ return {l:l,w:0,e:["i","u","b"].map(function(n){ var e=document.createElement(n); e.style.display="none"; LB.appendChild(e); return e; })}; }); els.forEach(function(x){ x.e[2].textContent=x.l.t; });
    I.querySelectorAll(".l3ms li").forEach(function(l,k){ l.classList.toggle("on",k===i); if(k===i){ l.firstChild.setAttribute("aria-current","step"); if(i&&innerWidth>900){ var y=l.offsetTop-I.offsetTop; if(y<I.scrollTop+10||y+l.offsetHeight>I.scrollTop+I.clientHeight-10) I.scrollTo({top:Math.max(0,y-90),behavior:"smooth"}); } } else l.firstChild.removeAttribute("aria-current"); }); btn(); }
  function use(k){ id=k; M=TM.M[k]; info(); w.load(TM.def(k),true); go(0,true); }
  w.on.frame=function(){ if(!sl.matches(":active")) sl.value=Math.round(w.t/w.dur()*1000); o.lay(K,w,els,v,lab); };
  w.on.end=function(){ w.play=false; if(st<M.s.length-1){ var s=st; tm=setTimeout(function(){ if(A===me&&st===s&&!w.play&&w.t>=w.dur()-0.01) go(st+1); },900); } else ended=true; btn(); };
  sl.oninput=function(){ clearTimeout(tm); w.play=false; ended=false; w.seek(sl.value/1000*w.dur()); btn(); };
  function play(){ clearTimeout(tm); if(ended) return go(0); if(!w.play&&w.t>=w.dur()-0.01) return go(Math.min(st+1,M.s.length-1)); w.play=!w.play; w.need=true; btn(); }
  R.addEventListener("click",function(e){ if(e.target===R) return shut(); var b=e.target.closest("button"); if(!b) return; var a=b.dataset.a; if(b.dataset.s){ go(+b.dataset.s); if(innerWidth<=900) q(".l3mg").scrollTo({top:0,behavior:"smooth"}); } else if(b.dataset.p) use(b.dataset.p); else if(a==="x") shut(); else if(a==="prev"&&st) go(st-1); else if(a==="next"&&st<M.s.length-1) go(st+1); else if(a==="play") play(); else if(a==="lab"){ lab=!lab; b.classList.toggle("off",!lab); b.setAttribute("aria-pressed",lab); w.need=true; } });
  function key(e){ if(e.key==="Escape"){ e.preventDefault(); e.stopPropagation(); return shut(); } if(e.key==="Tab"){ var f=[].slice.call(R.querySelectorAll("button:not(:disabled),input")), k=f.indexOf(document.activeElement); if(k<0||(e.shiftKey?k===0:k===f.length-1)){ e.preventDefault(); f[e.shiftKey?f.length-1:0].focus(); } return; } if(e.ctrlKey||e.metaKey||e.altKey||e.target.tagName==="INPUT") return; if(e.key===" "&&e.target.tagName!=="BUTTON"){ e.preventDefault(); play(); } else if(e.key==="ArrowLeft"&&st<M.s.length-1){ e.preventDefault(); go(st+1); } else if(e.key==="ArrowRight"&&st){ e.preventDefault(); go(st-1); } }
  document.addEventListener("keydown",key,true);
  var me=A={end:function(quiet){ clearTimeout(tm); document.removeEventListener("keydown",key,true); document.body.style.overflow=ov; w.on={}; w.play=false; if(!quiet) o.back(); R.remove(); if(!quiet&&last&&last.isConnected) last.focus({preventScroll:true}); }};
  use(o.ids[0]); }
function shut(quiet){ var a=A; if(!a) return; A=null; a.end(quiet); }
window.L3TW={open:open,shut:shut};
})();
