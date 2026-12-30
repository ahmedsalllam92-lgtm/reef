/* مكتبة البنود ثلاثية الأبعاد — المحرك: الخامات، أدوات البناء، المعدات، العمال، والخط الزمني.
   كل مشهد دالة في (الخطوة، الزمن) فقط، فالرجوع والتقديم يعطيان نفس الصورة دائماً. الوحدة = متر. */
(function(){
"use strict";
var T=window.THREE, V=function(x,y,z){ return new T.Vector3(x,y,z); };
var cl=function(v,a,b){ return Math.max(a==null?0:a,Math.min(b==null?1:b,v)); }, lp=function(a,b,k){ return a+(b-a)*k; };
var ss=function(a,b,x){ var t=cl((x-a)/(b-a)); return t*t*(3-2*t); };
var EZ={l:function(k){ return k; },s:function(k){ return k*k*(3-2*k); },o:function(k){ return 1-Math.pow(1-k,3); },b:function(k){ var c=1.4; return 1+(c+1)*Math.pow(k-1,3)+c*Math.pow(k-1,2); }};
function rnd(i){ var x=Math.sin(i*127.1+311.7)*43758.5453; return x-Math.floor(x); }
/* ---------- خامات إجرائية (بدون صور) ---------- */
function field(n,per,oct,seed){ var o=new Float32Array(n*n), L=[], q, i, j, tot=0, amp=1;
  for(q=0;q<oct;q++){ var p=per<<q, g=new Float32Array(p*p); for(i=0;i<p*p;i++) g[i]=rnd(i+seed*97+q*1013); L.push([p,g,amp]); tot+=amp; amp*=0.55; }
  for(j=0;j<n;j++) for(i=0;i<n;i++){ var s=0; for(q=0;q<oct;q++){ var P=L[q][0], G=L[q][1], x=i/n*P, y=j/n*P, xi=x|0, yi=y|0, fx=x-xi, fy=y-yi, x1=(xi+1)%P, y1=(yi+1)%P; fx=fx*fx*(3-2*fx); fy=fy*fy*(3-2*fy);
      s+=L[q][2]*lp(lp(G[yi*P+xi],G[yi*P+x1],fx),lp(G[y1*P+xi],G[y1*P+x1],fx),fy); } o[j*n+i]=s/tot; } return o; }
function canv(n,fn){ var c=document.createElement("canvas"); c.width=c.height=n; var x=c.getContext("2d"), d=x.createImageData(n,n), i, j; for(j=0;j<n;j++) for(i=0;i<n;i++){ var v=fn(i,j), k=(j*n+i)*4; if(typeof v==="number") v=[v,v,v]; d.data[k]=v[0]; d.data[k+1]=v[1]; d.data[k+2]=v[2]; d.data[k+3]=255; } x.putImageData(d,0,0); return c; }
function ctex(c,srgb){ var t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; t.anisotropy=8; if(srgb) t.colorSpace=T.SRGBColorSpace; return t; }
var TX=null;
function texs(){ if(TX) return TX; var n=256, a=field(n,4,6,1), b=field(n,16,4,2), c=field(n,64,2,3), w=field(n,3,3,5); TX={};
  function mk(k,f,h){ TX[k]={map:ctex(canv(n,function(i,j){ return f(j*n+i,i,j); }),true),bump:ctex(canv(n,function(i,j){ return (h||f)(j*n+i,i,j); }))}; }
  mk("con",function(q){ var p=c[q]>0.8?-16:0; return 214+(a[q]-0.5)*58+(c[q]-0.5)*18+p; });
  mk("soil",function(q){ return 188+(a[q]-0.5)*90+(b[q]-0.5)*70+(c[q]>0.74?28:0); });
  mk("sand",function(q){ return 222+(a[q]-0.5)*34+(c[q]-0.5)*36; });
  mk("grv",function(q){ return 150+(b[q]-0.5)*150+(c[q]-0.5)*90; });
  mk("wood",function(q,i,j){ var s=Math.sin((i/n*10+w[q]*5)*6.283)*0.5+0.5; return 205+s*26+(c[j*n+((i*3)%n)]-0.5)*22; });
  mk("asp",function(q){ return 150+(c[q]-0.5)*170+(a[q]-0.5)*30; });
  mk("met",function(q){ return 232+(a[q]-0.5)*26; });
  mk("bit",function(q){ return 190+(a[q]-0.5)*60+(c[q]-0.5)*80; });
  mk("tz",function(q){ var v=b[q]; if(c[q]>0.70) return [178,150,122]; if(c[q]<0.24) return [120,118,112]; return [232+(v-0.5)*30,227+(v-0.5)*30,214+(v-0.5)*30]; },function(){ return 200; });
  return TX; }
var MC={};
function m(col,o){ o=o||{}; var k=JSON.stringify([col,o]); if(MC[k]&&!o.own) return MC[k]; var t=o.t?texs()[o.t]:null, r=o.rep||1, map=null, bmp=null;
  if(t){ map=t.map; bmp=t.bump; if(r!==1){ map=map.clone(); map.repeat.set(r,r); map.needsUpdate=true; bmp=bmp.clone(); bmp.repeat.set(r,r); bmp.needsUpdate=true; } }
  var M=new T.MeshStandardMaterial({color:col,roughness:o.r==null?0.85:o.r,metalness:o.m||0,map:map,bumpMap:bmp,bumpScale:t?(o.bs==null?1.2:o.bs):1,transparent:o.op!=null&&o.op<1,opacity:o.op==null?1:o.op,side:o.ds?T.DoubleSide:T.FrontSide,vertexColors:!!o.vc,emissive:o.em||0,emissiveIntensity:o.ei==null?1:o.ei});
  if(o.op!=null&&o.op<1) M.depthWrite=o.dw!==false?false:true; if(o.env!=null) M.envMapIntensity=o.env; if(!o.own) MC[k]=M; return M; }
var C={con:function(){ return m(0xCFCBC2,{t:"con"}); },conW:0x8E8B84,conD:0xCFCBC2,reb:function(){ return m(0x8A4F33,{r:0.62,m:0.55}); },ply:function(){ return m(0xC8975A,{t:"wood",r:0.7}); },tim:function(){ return m(0xE0B87C,{t:"wood",r:0.75}); },
  yel:function(){ return m(0xF2B01E,{r:0.38,m:0.15}); },dark:function(){ return m(0x2B2E31,{r:0.6,m:0.3}); },rub:function(){ return m(0x1D1E20,{r:0.9}); },gls:function(){ return m(0x6FA3B8,{r:0.08,m:0.4,op:0.62}); },stl:function(){ return m(0xB9C0C5,{r:0.32,m:0.85,t:"met"}); },
  gal:function(){ return m(0xAEB6BA,{r:0.45,m:0.7}); },cop:function(){ return m(0xC9773C,{r:0.28,m:0.95}); },bit:function(){ return m(0x1C1D1F,{r:0.55,t:"bit"}); },red:function(){ return m(0xB23A2C,{r:0.5}); },wht:function(){ return m(0xEDEEEA,{r:0.5}); },blk:function(){ return m(0x141516,{r:0.6}); }};
/* ---------- أشكال ---------- */
function sh(o,c,r){ o.castShadow=c!==false; o.receiveShadow=r!==false; return o; }
function box(w,h,d,mat,x,y,z){ var g=new T.BoxGeometry(w,h,d), u=g.attributes.uv, D=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]], i; for(i=0;i<24;i++){ var f=D[i>>2]; u.setXY(i,u.getX(i)*f[0],u.getY(i)*f[1]); } var o=sh(new T.Mesh(g,mat)); if(x!=null) o.position.set(x,y,z); return o; }
/* صندوق أصله من أسفل — للصب والنمو الرأسي */
function bbx(x0,x1,y0,y1,z0,z1,mat){ var o=box(x1-x0,y1-y0,z1-z0,mat); o.geometry.translate(0,(y1-y0)/2,0); o.position.set((x0+x1)/2,y0,(z0+z1)/2); return o; }
function rbox(w,h,d,r,mat,x,y,z){ var o=sh(new T.Mesh(new T.RoundedBoxGeometry(w,h,d,3,Math.min(r,w/2.01,h/2.01,d/2.01)),mat)); if(x!=null) o.position.set(x,y,z); return o; }
function cyl(r,h,mat,x,y,z,seg,r2){ var o=sh(new T.Mesh(new T.CylinderGeometry(r2==null?r:r2,r,h,seg||20),mat)); if(x!=null) o.position.set(x,y,z); return o; }
function sph(r,mat,x,y,z){ var o=sh(new T.Mesh(new T.SphereGeometry(r,20,14),mat)); if(x!=null) o.position.set(x,y,z); return o; }
function grp(){ var g=new T.Group(), i; for(i=0;i<arguments.length;i++) if(arguments[i]) g.add(arguments[i]); return g; }
var UP=V(0,1,0), _d=V(0,0,0), _q=new T.Quaternion(), _m4=new T.Matrix4(), _s=V(1,1,1), _p=V(0,0,0);
function link(o,a,b){ _d.subVectors(b,a); var L=_d.length(); o.position.addVectors(a,b).multiplyScalar(0.5); if(L>1e-6) o.quaternion.setFromUnitVectors(UP,_d.divideScalar(L)); return L; }
function rod(a,b,r,mat,seg){ a=Array.isArray(a)?V(a[0],a[1],a[2]):a; b=Array.isArray(b)?V(b[0],b[1],b[2]):b; var o=cyl(r,a.distanceTo(b),mat,0,0,0,seg||10); link(o,a,b); return o; }
function crv(pts,t){ return new T.CatmullRomCurve3(pts.map(function(p){ return Array.isArray(p)?V(p[0],p[1],p[2]):p; }),false,"catmullrom",t==null?0.5:t); }
function tube(pts,r,mat,n,seg){ var c=pts.getPoint?pts:crv(pts,0.15), o=sh(new T.Mesh(new T.TubeGeometry(c,n||90,r,seg||12),mat)); o.userData.c=c; o.userData.n=o.geometry.index.count; return o; }
function draw(o,k){ var n=o.userData.n, s=(o.geometry.parameters.radialSegments||12)*6; o.geometry.setDrawRange(0,Math.floor(n*cl(k)/s)*s); o.visible=k>0.001; }
function ext(pts,d,mat,bev){ var s=new T.Shape(); pts.forEach(function(p,i){ i?s.lineTo(p[0],p[1]):s.moveTo(p[0],p[1]); }); var g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:!!bev,bevelSize:bev||0,bevelThickness:bev||0,bevelSegments:2}); g.translate(0,0,-d/2); return sh(new T.Mesh(g,mat)); }
/* أسياخ/عناصر متكررة تظهر واحداً بعد الآخر */
function bars(list,r,mat,seg){ var g=new T.CylinderGeometry(r,r,1,seg||7), o=sh(new T.InstancedMesh(g,mat,list.length)), L=list.map(function(b){ var a=V(b[0][0],b[0][1],b[0][2]), c=V(b[1][0],b[1][1],b[1][2]), d=c.clone().sub(a), l=d.length(); return {p:a.add(c).multiplyScalar(0.5),q:new T.Quaternion().setFromUnitVectors(UP,d.divideScalar(l)),l:l}; }); o.frustumCulled=false;
  o.set=function(k,drop){ var n=L.length, i, act=Math.min(n,6); for(i=0;i<n;i++){ var q=cl((k*(n+act)-i)/act), e=EZ.o(q); _p.copy(L[i].p); _p.y+=(1-e)*(drop==null?0.8:drop); if(q<=0) _s.set(0,0,0); else _s.set(1,L[i].l,1); o.setMatrixAt(i,_m4.compose(_p,L[i].q,_s)); } o.instanceMatrix.needsUpdate=true; o.visible=k>0; }; o.set(0); return o; }
function insts(geo,mat,list){ var o=sh(new T.InstancedMesh(geo,mat,list.length)); o.frustumCulled=false; var E=new T.Euler();
  o.set=function(k,drop,act){ var n=list.length, i; act=act||Math.min(n,8); for(i=0;i<n;i++){ var b=list[i], q=cl((k*(n+act)-i)/act), e=EZ.o(q); _p.set(b[0],b[1]+(1-e)*(drop==null?0.5:drop),b[2]); _q.setFromEuler(E.set(b[4]||0,b[3]||0,b[5]||0)); var s=q<=0?0:(b[6]||1); _s.set(s,s,s); o.setMatrixAt(i,_m4.compose(_p,_q,_s)); } o.instanceMatrix.needsUpdate=true; o.visible=k>0; }; o.set(0); return o; }
/* حبيبات متساقطة/متطايرة: fn(i,ph,out) */
function parts(n,r,mat,fn){ var o=new T.InstancedMesh(new T.IcosahedronGeometry(r,0),mat,n); o.frustumCulled=false; o.castShadow=false; _q.identity();
  o.at=function(t,sp){ _q.identity(); for(var i=0;i<n;i++){ var ph=(t*(sp||1)+rnd(i))%1, s=fn(i,ph,_p); if(s==null) s=1; _s.set(s,s,s); o.setMatrixAt(i,_m4.compose(_p,_q,_s)); } o.instanceMatrix.needsUpdate=true; }; return o; }
/* ---------- أرض قابلة للحفر والردم بوجوه قطاع ---------- */
function ax(a,b,n,ex){ var o=[], i; for(i=0;i<=n;i++) o.push(a+(b-a)*i/n); (ex||[]).forEach(function(v){ o.push(v-0.012,v+0.012); }); o.sort(function(x,y){ return x-y; }); return o.filter(function(v,i){ return v>=a-1e-6&&v<=b+1e-6&&(!i||v-o[i-1]>1e-4); }); }
function terrain(xs,zs,base,mat){ var nx=xs.length, nz=zs.length, R=14, i, j, pos=[], uv=[], idx=[], nTop=nx*nz;
  for(j=0;j<nz;j++) for(i=0;i<nx;i++){ pos.push(xs[i],0,zs[j]); uv.push(xs[i],zs[j]); }
  for(j=0;j<nz-1;j++) for(i=0;i<nx-1;i++){ var a=j*nx+i; idx.push(a,a+nx,a+1,a+1,a+nx,a+nx+1); }
  var sk=[]; function side(n,pt,flip,ux){ var s=pos.length/3, r, k; for(r=0;r<=R;r++) for(k=0;k<n;k++){ var p=pt(k); pos.push(p[0],0,p[1]); uv.push(ux?p[0]:p[1],0); sk.push([p[2],r/R,ux]); } for(r=0;r<R;r++) for(k=0;k<n-1;k++){ var a=s+r*n+k; if(!flip) idx.push(a,a+1,a+n,a+1,a+n+1,a+n); else idx.push(a,a+n,a+1,a+1,a+n,a+n+1); } }
  side(nx,function(k){ return [xs[k],zs[nz-1],(nz-1)*nx+k]; },true,true); side(nx,function(k){ return [xs[k],zs[0],k]; },false,true);
  side(nz,function(k){ return [xs[0],zs[k],k*nx]; },true,false); side(nz,function(k){ return [xs[nx-1],zs[k],k*nx+nx-1]; },false,false);
  var g=new T.BufferGeometry(), P=new T.Float32BufferAttribute(pos,3), U=new T.Float32BufferAttribute(uv,2), K=new T.Float32BufferAttribute(new Float32Array(pos.length),3); g.setAttribute("position",P); g.setAttribute("uv",U); g.setAttribute("color",K); g.setIndex(idx);
  var o=sh(new T.Mesh(g,mat||m(0xffffff,{t:"soil",vc:1,r:1,bs:3}))), c=new T.Color(); o.frustumCulled=false;
  /* h(x,z) ارتفاع · colT(x,z,y) لون السطح · colS(y,x,z) لون القطاع */
  o.set=function(h,colT,colS){ var i,j,k; for(j=0;j<nz;j++) for(i=0;i<nx;i++){ k=j*nx+i; var y=h(xs[i],zs[j]); P.setY(k,y); U.setXY(k,xs[i]-y*0.8,zs[j]-y*0.8); c.set(colT(xs[i],zs[j],y)); K.setXYZ(k,c.r,c.g,c.b); }
    for(k=0;k<sk.length;k++){ var v=nTop+k, y=lp(P.getY(sk[k][0]),base,sk[k][1]); P.setY(v,y); U.setY(v,y); c.set(colS(y,P.getX(v),P.getZ(v),P.getY(sk[k][0]))); K.setXYZ(v,c.r,c.g,c.b); }
    P.needsUpdate=K.needsUpdate=U.needsUpdate=true; g.computeVertexNormals(); }; return o; }
var STR=[[0.16,0x7A5A38],[0.75,0xA98253],[1.5,0xBD9763],[9,0xA7865C]];
function strata(y,x){ var d=-y+Math.sin((x||0)*1.7)*0.03, i; for(i=0;i<STR.length;i++) if(d<STR[i][0]) return STR[i][1]; return 0x9A7A52; }
/* قاعدة المجسم */
function plinth(x0,x1,z0,z1,y){ var w=x1-x0+0.9, d=z1-z0+0.9, g=grp(rbox(w,0.34,d,0.1,m(0x0E3B27,{r:0.4,m:0.2}),0,-0.17,0),rbox(w-0.26,0.05,d-0.26,0.02,m(0xC9A55A,{r:0.35,m:0.7}),0,0.012,0)); g.position.set((x0+x1)/2,y-0.03,(z0+z1)/2); return g; }
/* ---------- حركة المفاصل ---------- */
function ik2(a,c,l1,l2,pole){ var d=c.clone().sub(a), L=cl(d.length(),Math.abs(l1-l2)+0.01,l1+l2-0.001); d.normalize(); var x=(l1*l1-l2*l2+L*L)/(2*L), h=Math.sqrt(Math.max(0,l1*l1-x*x)), n=pole.clone().sub(d.clone().multiplyScalar(pole.dot(d))).normalize(); return {j:a.clone().addScaledVector(d,x).addScaledVector(n,h),e:a.clone().addScaledVector(d,L)}; }
/* ---------- عامل ---------- */
function worker(o){ o=o||{}; var g=new T.Group(), vest=m(o.vest||0xF07F1B,{r:0.75}), sh1=m(o.shirt||0x31506B,{r:0.9}), pant=m(o.pant||0x3A4350,{r:0.95}), skin=m(0xB98260,{r:0.7}), boot=m(0x2A211B,{r:0.8}), hel=m(o.hel||0xF3F2EC,{r:0.3}), lite=m(0xE9EFD9,{r:0.3,em:0x3a3d30});
  var body=new T.Group(), cap=function(r,l,mt){ return sh(new T.Mesh(new T.CapsuleGeometry(r,l,5,12),mt)); };
  var to=cap(0.155,0.27,vest); to.scale.set(1.12,1,0.78); to.position.y=0.29; var hip=cap(0.14,0.06,pant); hip.scale.set(1.12,1,0.85); hip.position.y=0.03;
  var b1=cyl(0.177,0.045,lite,0,0.2,0,24), b2=cyl(0.179,0.045,lite,0,0.36,0,24); b1.scale.z=b2.scale.z=0.72; var nk=cyl(0.05,0.1,skin,0,0.57,0,12), hd=sph(0.105,skin,0,0.69,0); hd.scale.set(0.9,1.1,0.98);
  var hm=sh(new T.Mesh(new T.SphereGeometry(0.128,22,10,0,6.283,0,1.6),hel)); hm.position.set(0,0.715,0); var br=cyl(0.15,0.014,hel,0,0.715,0.03,24); body.add(to,hip,b1,b2,nk,hd,hm,br); g.add(body);
  var L={}; ["l","r"].forEach(function(s){ L[s]={ua:cap(0.052,0.2,sh1),fa:cap(0.042,0.2,sh1),ha:sph(0.05,m(0xD9B23A,{r:0.9})),th:cap(0.075,0.3,pant),sn:cap(0.058,0.32,pant),ft:rbox(0.1,0.09,0.26,0.035,boot)}; for(var k in L[s]) g.add(L[s][k]); });
  /* q: p,ry,lean,hip,walk,l:[x,y,z],r:[x,y,z] — أهداف الأيدي بإحداثيات العامل (الأمام +z) */
  g.pose=function(q){ if(q.p) g.position.set(q.p[0],q.p[1],q.p[2]); if(q.ry!=null) g.rotation.y=q.ry; var H=q.hip==null?0.9:q.hip, ln=q.lean||0, hz=q.hz||0; body.position.set(0,H,hz); body.rotation.x=ln;
    ["l","r"].forEach(function(s){ var sg=s==="l"?1:-1, A=L[s], sw=q.walk!=null?Math.sin(q.walk*6.283+(sg>0?0:3.1416)):0, a=V(sg*0.215,0.47,0).applyAxisAngle(V(1,0,0),ln); a.y+=H; a.z+=hz; var tg=q[s]?V(q[s][0],q[s][1],q[s][2]):V(sg*0.27,H-0.02,hz+0.08-sw*0.22), k=ik2(a,tg,0.29,0.29,V(sg*0.6,-0.7,-0.6)); link(A.ua,a,k.j); link(A.fa,k.j,k.e); A.ha.position.copy(k.e);
      var h=V(sg*0.095,H,hz), kn=q.kneel&&sg<0, f=V(sg*0.12,kn?0.06:0.07+Math.max(0,q.walk!=null?Math.cos(q.walk*6.283+(sg>0?0:3.1416)):0)*0.09,kn?hz-0.42:(q.kneel?hz+0.24:(q.st||0)*sg+sw*0.26)); var K=ik2(h,f,0.42,0.43,V(sg*0.12,0,1)); link(A.th,h,K.j); link(A.sn,K.j,K.e); A.ft.position.set(K.e.x,Math.max(0.045,K.e.y-0.03),K.e.z+(kn?-0.06:0.05)); A.ft.rotation.x=kn?1.1:0; }); return g; };
  g.pose({}); return g; }
/* ---------- معدات ---------- */
function wheel(r,w){ var g=grp(cyl(r,w,C.rub(),0,0,0,28),cyl(r*0.56,w+0.03,m(0xD8D8D2,{r:0.4,m:0.5}),0,0,0,20),cyl(r*0.18,w+0.07,C.dark(),0,0,0,12)); g.children.forEach(function(c){ c.rotation.x=Math.PI/2; }); return g; }
function excavator(sc){ var g=new T.Group(), Y=C.yel(), D=C.dark(), h=new T.Group(), tr=[], i; sc=sc||1;
  [-1,1].forEach(function(s){ var t=rbox(4.1,0.86,0.55,0.4,C.rub(),0,0.44,s*1.02); g.add(t); for(var i=0;i<6;i++){ var w=cyl(i===0||i===5?0.3:0.19,0.58,D,-1.55+i*0.62,i===0||i===5?0.44:0.27,s*1.02,18); w.rotation.x=Math.PI/2; g.add(w); } for(i=0;i<20;i++){ var c=box(0.1,0.05,0.6,D,-1.55+i*0.163,0.885,s*1.02); g.add(c); } });
  g.add(rbox(2.4,0.4,1.6,0.1,D,0,0.62,0),cyl(0.75,0.22,D,0,0.92,0,28));
  h.position.y=1.03; h.add(rbox(3.5,0.22,2.5,0.06,D,-0.25,0.12,0),rbox(1.9,1.02,2.42,0.16,Y,-1.02,0.72,0),rbox(0.75,0.9,2.46,0.22,m(0x3A3D40,{r:0.5,m:0.3}),-1.8,0.62,0),rbox(1.5,0.42,0.9,0.08,Y,0.72,0.42,-0.74));
  var cab=grp(rbox(1.5,1.55,0.98,0.12,Y,0,0.78,0),rbox(1.52,0.82,0.86,0.08,C.gls(),0.03,1.0,0),rbox(1.2,0.82,1.0,0.06,C.gls(),0.02,1.0,0),rbox(1.56,0.1,1.04,0.05,Y,0,1.58,0)); cab.position.set(0.72,0.2,0.72); h.add(cab); [0,1,2,3].forEach(function(i){ h.add(box(0.5,0.03,0.5,D,-1.2+i*0.02,1.245,-0.5+i*0.33)); }); h.add(cyl(0.05,0.5,D,-1.35,1.45,-0.7,10));
  var bm=ext([[-0.2,-0.22],[0.35,-0.3],[2.7,0.42],[5.5,-0.12],[5.55,0.16],[2.6,1.02],[1.6,0.86],[-0.22,0.22]],0.42,Y,0.03), st=ext([[-0.62,0.02],[-0.5,0.3],[0.2,0.3],[2.9,0.12],[2.9,-0.12],[0.2,-0.24]],0.3,Y,0.03), bk=new T.Group();
  var bs=ext([[0,0.1],[0.5,0.16],[0.86,-0.3],[0.78,-0.86],[0.36,-1.1],[-0.12,-1.02],[0.12,-0.82],[0.5,-0.7],[0.6,-0.32],[0.36,-0.02],[0.02,-0.1]],0.98,D,0.02); bk.add(bs); [-0.48,0.48].forEach(function(z){ bk.add(ext([[0,0.1],[0.5,0.16],[0.86,-0.3],[0.78,-0.86],[0.36,-1.1],[-0.12,-1.02],[-0.06,-0.4]],0.04,D).translateZ(z)); }); for(i=0;i<5;i++) bk.add(box(0.22,0.05,0.09,C.stl(),-0.2,-1.0,-0.42+i*0.21));
  var ld=sph(0.44,m(0xA98253,{t:"soil",r:1}),0.26,-0.42,0); ld.scale.set(0.9,0.75,0.98); bk.add(ld);
  var pv=new T.Group(); pv.position.set(0.55,0.55,-0.12); pv.add(bm,st,bk); h.add(pv); var H=[0,1,2,3].map(function(i){ var a=cyl(0.085,1.5,D,0,0,0,14), b=cyl(0.045,1.4,C.stl(),0,0,0,12); pv.add(a,b); return [a,b]; });
  function jack(k,a,b){ var L=a.distanceTo(b), d=b.clone().sub(a).normalize(); link(H[k][0],a,a.clone().addScaledVector(d,1.5)); link(H[k][1],b.clone().addScaledVector(d,-1.4),b); H[k][0].visible=H[k][1].visible=L>0.3; }
  g.add(h); g.scale.setScalar(sc);
  /* reach: طول الذراع الأفقي حتى مفصل القادوس · y: ارتفاعه عن الأرض · turn · curl · load 0..1 */
  g.pose=function(q){ if(q.p) g.position.set(q.p[0],q.p[1],q.p[2]); if(q.ry!=null) g.rotation.y=q.ry; h.rotation.y=q.turn||0; var x=(q.reach||6)/sc-0.55, y=(q.y==null?1:q.y)/sc-1.58, c=V(x,y,0), r=ik2(V(0,0,0),c,5.52,2.9,V(0,1,0)); var a1=Math.atan2(r.j.y,r.j.x), a2=Math.atan2(r.e.y-r.j.y,r.e.x-r.j.x); bm.rotation.z=a1; st.position.copy(r.j); st.rotation.z=a2; bk.position.copy(r.e); bk.rotation.z=q.curl||0; ld.visible=(q.load||0)>0.02; ld.scale.setScalar(Math.max(0.01,(q.load||0)*0.95));
    var R=function(px,py,an){ return V(px*Math.cos(an)-py*Math.sin(an),px*Math.sin(an)+py*Math.cos(an),0); }; var z=[0.3,-0.3]; z.forEach(function(zz,i){ var a=V(0.25,-0.55,zz), b=R(2.5,0.4,a1); b.z=zz; jack(i,a,b); }); jack(2,R(2.4,1.0,a1),r.j.clone().add(R(-0.5,0.2,a2))); jack(3,r.j.clone().add(R(0.15,0.36,a2)),r.e.clone().add(R(-0.2,0.24,a2))); return g; };
  g.tip=function(){ var v=V(-0.05,-1,0); g.updateMatrixWorld(true); return bk.localToWorld(v); };
  g.pose({}); return g; }
function mixer(){ var g=new T.Group(), W=[], wt=m(0xF4F4F0,{r:0.35}), gr=m(0x1C6B45,{r:0.4}); g.add(rbox(7.2,0.3,0.95,0.05,C.dark(),0,0.95,0)); [[-2.6],[-1.4],[1.0],[2.35]].forEach(function(a){ [-1,1].forEach(function(s){ var w=wheel(0.52,0.36); w.position.set(-a[0]*1.05,0.52,s*0.98); W.push(w); g.add(w); }); });
  g.add(rbox(1.75,1.95,2.35,0.18,wt,2.95,1.95,0),rbox(0.1,0.85,2.1,0.05,C.gls(),3.82,2.3,0),rbox(1.0,0.72,2.38,0.06,C.gls(),3.1,2.32,0),rbox(0.3,0.42,2.36,0.06,C.dark(),3.75,1.1,0),rbox(1.2,0.12,2.3,0.05,gr,2.9,2.98,0)); [-0.8,0.8].forEach(function(z){ g.add(cyl(0.1,0.06,m(0xFFF4D0,{em:0x887744}),3.92,1.12,z,16).rotateZ(1.57)); });
  var pr=[[0.02,-2.5],[0.5,-2.45],[0.78,-1.8],[1.18,-0.5],[1.2,0.5],[0.9,1.5],[0.45,2.05],[0.02,2.1]].map(function(p){ return new T.Vector2(p[0],p[1]); }), dr=sh(new T.Mesh(new T.LatheGeometry(pr,36),wt)), sp=new T.Group(); for(var i=0;i<3;i++){ var c=[]; for(var k=0;k<=24;k++){ var u=k/24, y=-2.0+u*3.6, R=y<-1.8?0.75:(y<-0.5?lp(0.78,1.18,(y+1.8)/1.3):(y<0.5?1.19:lp(1.19,0.86,(y-0.5)/1.1))); c.push([Math.cos(u*5+i*2.09)*(R+0.012),y,Math.sin(u*5+i*2.09)*(R+0.012)]); } sp.add(tube(c,0.045,gr,60,6)); }
  var D=grp(dr,sp), dh=new T.Group(); dh.add(D); dh.rotation.z=Math.PI/2-0.2+Math.PI; dh.position.set(-0.55,2.35,0); D.rotation.x=0; g.add(dh,rbox(0.4,1.0,1.4,0.05,gr,1.55,1.55,0),box(0.12,1.6,0.12,gr,-2.75,1.8,0.6),box(0.12,1.6,0.12,gr,-2.75,1.8,-0.6)); g.add(ext([[0,0],[0.9,-0.9],[1.02,-0.8],[0.12,0.12]],0.45,gr).translateX(-3.9).translateY(2.6)); g.spin=function(t){ D.rotation.y=t*1.6; }; return g; }
/* ذراع مضخة خرسانة: من قاعدة ثابتة إلى نقطة الصب */
function pump(bx,by,bz,L){ var g=new T.Group(), wt=m(0xF4F4F0,{r:0.35}), gr=m(0x1C6B45,{r:0.4}), a=cyl(0.17,L,wt,0,0,0,10,0.13), b=cyl(0.13,L,wt,0,0,0,10,0.09), pa=cyl(0.06,L,gr,0,0,0,10), pb=cyl(0.06,L,gr,0,0,0,10), hs=cyl(0.075,1.5,C.rub(),0,0,0,12), j=sph(0.22,gr), j2=sph(0.14,gr); g.add(a,b,pa,pb,hs,j,j2,cyl(0.36,2.4,gr,bx,by-1.2,bz,20),rbox(1.7,0.5,1.7,0.08,C.dark(),bx,by-2.5,bz)); var st=parts(26,0.05,m(C.conW,{r:0.5}),function(i,ph,p){ p.set((rnd(i+9)-0.5)*0.1,-ph*g.fall,(rnd(i+5)-0.5)*0.1); return 0.8+rnd(i)*0.7; }); g.add(st); g.fall=1;
  g.to=function(x,y,z,t,on){ var A=V(bx,by,bz), E=V(x,y+1.5,z), r=ik2(A,E,L,L,V(0,1,0)); link(a,A,r.j); link(b,r.j,r.e); var o=V(0,0.2,0); link(pa,A.clone().add(o),r.j.clone().add(o)); link(pb,r.j.clone().add(o),r.e.clone().add(o)); j.position.copy(r.j); j2.position.copy(r.e); hs.position.set(x,y+0.75,z); st.visible=!!on; if(on){ st.position.set(x,y,z); st.at(t,2.2); } }; return g; }
function plate(){ var g=new T.Group(), b=grp(rbox(0.62,0.08,0.5,0.03,C.dark(),0,0.05,0),rbox(0.4,0.3,0.34,0.05,C.yel(),0.02,0.28,0),cyl(0.1,0.2,C.dark(),0.05,0.5,0,14)); g.add(b,rod([-0.2,0.25,0.17],[-0.95,0.98,0.17],0.018,C.dark()),rod([-0.2,0.25,-0.17],[-0.95,0.98,-0.17],0.018,C.dark()),rod([-0.95,0.98,0.2],[-0.95,0.98,-0.2],0.022,C.rub())); g.jit=function(t){ b.position.y=Math.abs(Math.sin(t*38))*0.018; }; return g; }
function flame(){ var g=new T.Group(), a=[[0.07,0.5,0x4AA3FF,0.5],[0.12,0.8,0xFFB347,0.42],[0.16,1.0,0xFF6A1F,0.22]].map(function(f){ var c=new T.Mesh(new T.ConeGeometry(f[0],f[1],16,1,true),new T.MeshBasicMaterial({color:f[2],transparent:true,opacity:f[3],blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide})); c.geometry.translate(0,-f[1]/2,0); c.rotation.x=Math.PI; c.userData.k=1; g.add(c); return c; }); var l=new T.PointLight(0xFF8A30,2.5,3); l.position.y=0.5; g.add(l); a.forEach(function(c){ c.rotation.x=0; c.scale.y=-1; }); g.fl=function(t){ a.forEach(function(c,i){ c.scale.set(1+Math.sin(t*31+i*2)*0.14,-(1+Math.sin(t*43+i)*0.18),1+Math.cos(t*29+i)*0.14); }); l.intensity=2.5+Math.sin(t*37)*0.7; }; return g; }
/* لوحة نص تُرسم على سطح */
function sign(tx,w,h,bg,fg,fs){ var c=document.createElement("canvas"), k=256; c.width=Math.round(w*k); c.height=Math.round(h*k); var x=c.getContext("2d"); x.fillStyle=bg||"#fff"; x.fillRect(0,0,c.width,c.height); x.fillStyle=fg||"#111"; x.font="800 "+Math.round(h*k*(fs||0.42))+"px "+(E.font||"Tahoma,sans-serif"); x.textAlign="center"; x.textBaseline="middle"; x.direction=/[\u0600-\u06FF]/.test(tx)?"rtl":"ltr"; x.fillText(tx,c.width/2,c.height/2,c.width*0.94); var t=new T.CanvasTexture(c); t.colorSpace=T.SRGBColorSpace; t.anisotropy=8; return sh(new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:t,roughness:0.5})),false); }
/* ---------- الخط الزمني ---------- */
function Sys(def){ var S=this; S.def=def; S.g=new T.Group(); S.an=def.steps.map(function(){ return []; }); S.lb=def.steps.map(function(){ return []; }); S.cs=-1; S.ct=0;
  var cur=0; S.step=function(i){ cur=i; return S; }; S.add=function(){ for(var i=0;i<arguments.length;i++) if(arguments[i]) S.g.add(arguments[i]); return arguments[0]; };
  S.a=function(t0,t1,fn,ez){ S.an[cur].push({a:t0,b:t1,f:fn,e:EZ[ez||"s"]}); return S; };
  /* عنصر مؤقت: ظاهر داخل خطوته فقط */
  S.tmp=function(o,t0,t1,fn){ if(!o.parent) S.g.add(o); S.an[cur].push({tmp:1,o:o,a:t0,b:t1,f:fn}); return S; };
  S.show=function(o,t0,drop){ if(!o.parent) S.g.add(o); var y=o.position.y; return S.a(t0,t0+0.7,function(k){ o.visible=k>0; o.position.y=y+(1-k)*(drop==null?0.7:drop); },"o"); };
  S.hide=function(o,t0,up){ var y=o.position.y; S.a(t0,t0+0.9,function(k){ if(k>0){ o.visible=k<1; o.position.y=y+k*(up==null?1.4:up); } }); return S; };
  S.pour=function(o,t0,t1){ if(!o.parent) S.g.add(o); o.material=o.material.clone(); var w=new T.Color(C.conW), d=new T.Color(o.userData.dry||C.conD), i=cur; S.a(t0,t1,function(k){ o.visible=k>0; o.scale.y=Math.max(0.001,k); },"l"); S.dry=S.dry||[]; S.dry.push(function(st){ var q=st<=i?0:st===i+1?0.65:1; o.material.color.copy(w).lerp(d,q); o.material.roughness=lp(0.42,0.88,q); }); return S; };
  S.label=function(p,t,at){ S.lb[cur].push({p:V(p[0],p[1],p[2]),t:t,at:at||0}); return S; };
  def.build(S,E);
  S.apply=function(st,t){ var full=st!==S.cs||t<S.ct, i, j, x, k; if(full){ for(i=S.an.length-1;i>=0;i--) for(j=S.an[i].length-1;j>=0;j--){ x=S.an[i][j]; if(x.tmp) x.o.visible=false; else x.f(0,0); } for(i=0;i<st;i++) for(j=0;j<S.an[i].length;j++){ x=S.an[i][j]; if(!x.tmp) x.f(1,99); } (S.dry||[]).forEach(function(f){ f(st); }); }
    for(j=0;j<S.an[st].length;j++){ x=S.an[st][j]; if(x.tmp){ var on=t>=x.a&&t<=x.b; x.o.visible=on; if(on&&x.f) x.f((t-x.a)/(x.b-x.a),t); } else { k=x.e(cl((t-x.a)/Math.max(0.001,x.b-x.a))); if(k>0) x.f(k,t); } } S.cs=st; S.ct=t; };
}
/* ---------- المشاهد ---------- */
function Viewer(el){ var W=this; W.el=el; var r=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:"high-performance",preserveDrawingBuffer:!!window.__L3SHOT}); W.r=r; r.shadowMap.enabled=true; r.shadowMap.type=T.PCFSoftShadowMap; r.toneMapping=T.ACESFilmicToneMapping; r.toneMappingExposure=1.02; el.appendChild(r.domElement); r.domElement.style.cssText="display:block;width:100%;height:100%;touch-action:none;outline:none";
  var sc=W.sc=new T.Scene(), cam=W.cam=new T.PerspectiveCamera(32,1,0.3,140), pm=new T.PMREMGenerator(r); sc.environment=pm.fromScene(new T.RoomEnvironment(),0.04).texture; sc.environmentIntensity=0.42; pm.dispose();
  var sun=W.sun=new T.DirectionalLight(0xFFF1DB,2.7); sun.position.set(9,17,11); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048); sun.shadow.bias=-0.0004; sun.shadow.normalBias=0.035; sun.shadow.radius=3.5; sc.add(sun,sun.target,new T.HemisphereLight(0xDDEBFF,0x9A7F58,0.55));
  var fl=new T.Mesh(new T.CircleGeometry(60,48),new T.ShadowMaterial({opacity:0.16})); fl.rotation.x=-Math.PI/2; fl.receiveShadow=true; W.floor=fl; sc.add(fl);
  var oc=W.oc=new T.OrbitControls(cam,r.domElement); oc.enableDamping=true; oc.dampingFactor=0.08; oc.maxPolarAngle=1.53; oc.minDistance=1.6; oc.maxDistance=48; oc.enablePan=true; W.touched=false; oc.addEventListener("start",function(){ W.touched=true; W.fly=null; });
  W.step=0; W.t=0; W.play=false; W.speed=1; W.solo=false; W.on={}; W.dead=false; W.hq=!/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)&&!W.low; W.need=true;
  W.size=function(){ var w=el.clientWidth||10, h=el.clientHeight||10, pr=Math.min(window.devicePixelRatio||1,W.hq?2:1.6); r.setPixelRatio(pr); r.setSize(w,h,false); cam.aspect=w/h; cam.fov=w<h?46:(w/h<1.25?38:32); cam.updateProjectionMatrix(); if(W.cp){ W.cp.setPixelRatio(pr); W.cp.setSize(w,h); } W.need=true; };
  W.fx=function(on){ if(on&&!W.cp){ try{ var rt=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:4}), c=new T.EffectComposer(r,rt); c.addPass(new T.RenderPass(sc,cam)); var g=new T.GTAOPass(sc,cam,4,4); g.blendIntensity=0.85; g.updateGtaoMaterial({radius:0.45,distanceExponent:1.4,thickness:1,scale:1.1,samples:12}); g.updatePdMaterial({lumaPhi:10,depthPhi:2,normalPhi:3,radius:6,rings:2,samples:12}); c.addPass(g); c.addPass(new T.OutputPass()); W.cp=c; W.size(); }catch(e){ W.cp=null; } } W.hq=on&&!!W.cp; W.need=true; };
  W.load=function(def){ if(W.S){ sc.remove(W.S.g); W.S.g.traverse(function(o){ if(o.geometry) o.geometry.dispose(); }); } var S=W.S=new Sys(def); sc.add(S.g); S.g.traverse(function(o){ if(o.isMesh&&o.material.transparent) o.castShadow=false; }); var b=def.bounds; fl.position.y=b[2]-0.36; var cx=(b[0]+b[1])/2, cz=(b[4]+b[5])/2, R=Math.hypot(b[1]-b[0],b[5]-b[4])/2+1.5; sun.target.position.set(cx,0,cz); var sd=def.sun||[0.5,1,0.62]; sun.position.set(cx+sd[0]*22,sd[1]*22,cz+sd[2]*22); var s=sun.shadow.camera; s.left=-R; s.right=R; s.top=R; s.bottom=-R; s.near=2; s.far=60; s.updateProjectionMatrix(); W.go(0,0,true); };
  W.view=function(st){ var c=W.S.def.steps[st].cam||W.S.def.cam, n=cam.aspect<0.8?1.32:cam.aspect<1.25?1.14:1, l=V(c[3],c[4],c[5]), p=V(c[0],c[1],c[2]); return {p:l.clone().add(p.sub(l).multiplyScalar(n)),l:l}; };
  W.go=function(st,t,snap){ W.step=st; W.t=t||0; W.touched=false; var v=W.view(st); if(snap){ cam.position.copy(v.p); oc.target.copy(v.l); W.fly=null; } else W.fly={a:cam.position.clone(),b:oc.target.clone(),p:v.p,l:v.l,k:0}; W.S.apply(st,W.t); W.need=true; };
  W.seek=function(t){ W.t=t; W.S.apply(W.step,t); W.need=true; };
  W.dur=function(i){ return W.S.def.steps[i==null?W.step:i].d; };
  W.render=function(){ if(W.hq&&W.cp) W.cp.render(); else r.render(sc,cam); };
  var last=0, slow=0, fr=0; function loop(now){ if(W.dead) return; requestAnimationFrame(loop); if(!W.S||!el.isConnected){ if(W.S&&!el.isConnected) W.kill(); return; } if(document.hidden){ last=now; return; } var dt=Math.min(0.1,(now-last)/1000)||0.016; last=now;
    if(W.fly){ var f=W.fly; f.k=Math.min(1,f.k+dt/1.5); var e=EZ.s(f.k); cam.position.lerpVectors(f.a,f.p,e); oc.target.lerpVectors(f.b,f.l,e); if(f.k>=1) W.fly=null; W.need=true; }
    if(W.play){ W.t+=dt*W.speed; var d=W.dur(); if(W.t>=d){ W.t=d; W.S.apply(W.step,d); if(W.on.end) W.on.end(); } else W.S.apply(W.step,W.t); if(!W.touched&&!W.fly){ var a=dt*0.012, o=cam.position.clone().sub(oc.target).applyAxisAngle(UP,Math.sin(W.t*0.35+0.5)>0?a:-a); cam.position.copy(oc.target).add(o); } W.need=true; }
    if(oc.update()) W.need=true; if(W.need){ W.need=false; W.render(); if(W.on.frame) W.on.frame(); if(W.hq&&!window.__L3SHOT){ fr++; if(fr>8){ slow=dt>0.045?slow+1:Math.max(0,slow-0.5); if(slow>14){ W.fx(false); slow=0; } } } } }
  W.kill=function(){ if(W.dead) return; W.dead=true; try{ ro.disconnect(); }catch(e){} if(W.S) W.S.g.traverse(function(o){ if(o.geometry) o.geometry.dispose(); }); oc.dispose(); r.dispose(); try{ r.forceContextLoss(); }catch(e){} MC={}; TX=null; };
  var ro=new ResizeObserver(function(){ W.size(); }); ro.observe(el); W.size(); if(W.hq) W.fx(true); requestAnimationFrame(loop); }
var E=window.L3E={T:T,V:V,cl:cl,lp:lp,ss:ss,EZ:EZ,rnd:rnd,m:m,C:C,box:box,bbx:bbx,rbox:rbox,cyl:cyl,sph:sph,grp:grp,link:link,rod:rod,crv:crv,tube:tube,draw:draw,ext:ext,bars:bars,insts:insts,parts:parts,ax:ax,terrain:terrain,strata:strata,plinth:plinth,ik2:ik2,worker:worker,wheel:wheel,excavator:excavator,mixer:mixer,pump:pump,plate:plate,flame:flame,sign:sign,sh:sh,Viewer:Viewer,SYS:{},font:""};
})();
