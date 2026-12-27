/* ---------- the shield tower: an armoured bunker with four field emitters that hold a thrown shield in the air ---------- */
let shdMat=null; const shdGeo={};
function shdMats(){ if(!shdMat){ const map=rbTex(SHD.map,1), g=rbTex(SHD.glow,1); shdMat=new THREE.MeshStandardMaterial({map,roughness:.36,metalness:.55,envMapIntensity:1,emissive:'#ffffff',emissiveMap:g,emissiveIntensity:1.9}); shdMat.onBeforeCompile=skinFx; shdMat.ready=Promise.all([map.ready,g.ready]); } return shdMat; }
// u,v run 0..1 over one drawing, v from its top
const sUV=(n,u,v)=>{ const [a,b,w,h]=SHD.R[n]; return [(a+1.5+clamp(u,0,1)*(w-3))/1024,1-(b+1.5+clamp(v,0,1)*(h-3))/1024]; };
let shX=null; const sx=()=>shX||(shX={ field:new THREE.MeshBasicMaterial({color:'#2f9dff',transparent:true,opacity:.2,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}), hot:new THREE.MeshBasicMaterial({color:'#58d2ff',transparent:true,opacity:.55,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}), steel:hamRaw('#7d838c',.45,.4), dark:hamRaw('#3b4048',.6,.3), sand:hamRaw('#6f5f45',1,0), cloth:new THREE.MeshStandardMaterial({color:'#25427e',roughness:.9,side:THREE.DoubleSide}), white:hamRaw('#dfe5ea',.8,0), edge:lamp('#5fdcff',1.6) });
const BH=.5, BW=.46;
function bunker(){ const s=solid();
  const wall=(p,n)=>{ if(n[1]>.6) return sUV('roof',.5+p[0]/BW/2,.5+p[2]/BW/2); const v=1-p[1]/BH, x=Math.abs(n[0]), z=Math.abs(n[2]); if(z>.8) return sUV(n[2]>0?'front':'side',.5+p[0]*Math.sign(n[2])/BW/2,v); if(x>.8) return sUV('side',.5-p[2]*Math.sign(n[0])/BW/2,v); const q=(p[0]*Math.sign(n[2])-p[2]*Math.sign(n[0]))*Math.SQRT1_2*Math.sign(n[0]*n[2]); return sUV('front',.075+q*.9,v); };
  const r=(h,c,y)=>oct(h,h,c,(a,b)=>[a,y,b]);
  s.loft([r(.455,.1,0),r(.455,.1,.035),r(.437,.1,.045),r(.437,.1,.25),r(.45,.1,.258),r(.45,.1,.288),r(.425,.1,.292),r(.425,.1,.47),r(.415,.095,BH)],wall,2);
  // the armour plates stand out from the wall, each with its own bevel
  const slab=(side,u0,u1,v0,v1,d)=>{ const n=side?'side':'front', a=side*Math.PI/2, c=Math.cos(a), q=Math.sin(a), at=(u,v,z)=>{ const x=(u-.5)*2*BW; return [x*c+z*q,(1-v)*BH,-x*q+z*c]; }, b=.012, bv=b/BH*1.4, sq=(k,z)=>[at(u0+b*k,v1-bv*k,z),at(u1-b*k,v1-bv*k,z),at(u1-b*k,v0+bv*k,z),at(u0+b*k,v0+bv*k,z)]; s.loft([sq(0,.42),sq(0,.42+d*.6),sq(1,.42+d)],(p)=>{ const x=p[0]*c-p[2]*q; return sUV(n,.5+x/BW/2,1-p[1]/BH); },2); };
  for(const [a,b] of [[.171,.32],[.336,.488],[.511,.663],[.685,.827]]) slab(0,a,b,-.02,.418,.06); for(const f of [1,2,3]) for(const [a,b] of [[.274,.48],[.514,.722]]) slab(f,a,b,-.02,.455,.06);
  // corner armour
  for(const x of [-1,1]) for(const z of [-1,1]){ const w=(k,y)=>oct(.075-k,.075-k,.045,(a,b)=>[x*.375+a,y,z*.375+b]); s.loft([w(0,.292),w(0,.49),w(.012,.51)],(p,n)=>n[1]>.6?sUV('roof',.5+p[0]/BW/2.1,.5+p[2]/BW/2.1):sUV('front',.075+(Math.abs(n[2])>.5?(p[0]-x*.375):(p[2]-z*.375))*.95,1-p[1]/.51),2); }
  // door hood, step and frame posts
  const u=(p,n)=>sUV('front',.5+p[0]/BW/2,1-p[1]/BH), bx=(x0,x1,v0,v1,z0,z1,t=0)=>{ const X=q=>(q-.5)*2*BW, q=(z,k)=>[[X(x0)+k,(1-v1)*BH+k],[X(x1)-k,(1-v1)*BH+k],[X(x1)-k,(1-v0)*BH-k],[X(x0)+k,(1-v0)*BH-k]].map(([a,b])=>[a,b,z]); s.loft([q(z0,0),q(z1-.008,0),q(z1,.006)],u,2); };
  bx(.365,.638,.523,.588,.43,.52); bx(.345,.655,.94,.998,.43,.53); bx(.37,.402,.588,.94,.43,.475); bx(.603,.635,.588,.94,.43,.475);
  // launch ring on the roof
  s.lathe([[.3,BH-.002],[.3,BH+.022],[.285,BH+.03],[.25,BH+.03],[.245,BH+.012],[.125,BH+.012],[.12,BH+.034],[.105,BH+.04],[.0001,BH+.04]],28,(i,a,r)=>sUV('roof',.5+Math.sin(a)*r/BW/2,.5+Math.cos(a)*r/BW/2));
  return s.done(); }
// four emitters lean in from the roof corners; their beams carry the shield
function emitters(){ const g=new THREE.Group(), x=sx(), c=(a,b,h,n=12)=>new THREE.CylinderGeometry(a,b,h,n); for(let i=0;i<4;i++){ const e=new THREE.Group(), add=(q,m,y)=>{ const o=new THREE.Mesh(q,m); o.position.y=y; e.add(o); }; add(c(.036,.044,.05),x.dark,.02); add(c(.031,.031,.06),x.dark,.07); add(c(.041,.036,.03),x.dark,.112); add(c(.028,.028,.006),x.edge,.13); add(new THREE.TorusGeometry(.03,.005,6,14).rotateX(Math.PI/2),x.edge,.062); const a=(i+.5)*Math.PI/2; e.position.set(Math.sin(a)*.345,BH+.012,Math.cos(a)*.345); e.rotation.order='YXZ'; e.rotation.set(-.55,a,0); g.add(e); } return g; }
function sandbags(){ const g=new THREE.Group(), q=new THREE.SphereGeometry(1,8,6); for(const x of [-1,1]) for(const [a,y,z,r] of [[.3,.035,.535,0],[.405,.035,.515,.35],[.485,.035,.44,1.1],[.35,.09,.522,.15],[.44,.09,.478,.75]]){ const o=new THREE.Mesh(q,sx().sand); o.position.set(x*a,y,z); o.scale.set(.06,.03,.036); o.rotation.y=x*r; g.add(o); } return g; }
/* the shield itself. measures are those of the drawing, 486 from middle to edge */
const DK=.31/486, sp=(x,y,z)=>[x*DK,y*DK,z*DK], faceUV=p=>sUV('face',.5+p[0]/DK/972,.5-p[1]/DK/972), backUV=p=>sUV('roof',.5+p[0]/DK/1700,.5-p[1]/DK/1700);
const RIM=[[440,-30],[478,-22],[488,0],[478,18],[426,26],[415,10],[409,20],[392,20],[387,6],[378,28],[300,46],[205,58]];
function turn(s,prof,a0,a1,n,uv,close){ const at=([r,z],q)=>sp(Math.cos(q)*r,Math.sin(q)*r,z), N=prof.length; for(let i=0;i+1<N+(close?1:0);i++){ const A=prof[i%N],B=prof[(i+1)%N], l=Math.hypot(B[0]-A[0],B[1]-A[1])||1, nr=(B[1]-A[1])/l, nz=(A[0]-B[0])/l, nn=q=>[Math.cos(q)*nr,Math.sin(q)*nr,nz], f=nz<-.4?backUV:uv; for(let j=0;j<n;j++){ const a=a0+(a1-a0)*j/n,b=a0+(a1-a0)*(j+1)/n; s.tri(at(A,a),at(A,b),at(B,b),f,nn(a),nn(b),nn(b)); s.tri(at(A,a),at(B,b),at(B,a),f,nn(a),nn(b),nn(a)); } } }
function boss(s){ const hex=(r,z)=>Array.from({length:6},(_,i)=>{ const a=Math.PI/6+i*Math.PI/3; return sp(Math.cos(a)*r,Math.sin(a)*r,z); }); s.loft([hex(208,40),hex(202,78),hex(150,94),hex(138,76),hex(104,74)],faceUV,2); turn(s,[[101,74],[92,88],[60,98],[.01,103]],0,6.28318531,18,faceUV);
  for(const q of [1,-1]){ const P=[[0,52],[100,-46],[74,-68],[0,2]].map(([x,y])=>[x*q,y]); if(q>0) P.reverse(); s.loft([P.map(([x,y])=>sp(x,y,90)),P.map(([x,y])=>sp(x,y,116))],p=>sUV('face',.5+p[0]/DK/972*.9,.5-p[1]/DK/972),2); } }
function blade(s,a){ const c=Math.cos(a), q=Math.sin(a), at=([r,t],z)=>sp(c*r-q*t,q*r+c*t,z), P=[[462,-172],[560,-150],[628,-40],[700,92],[590,78],[498,150],[470,60]], mid=P.reduce((m,p)=>[m[0]+p[0]/7,m[1]+p[1]/7],[0,0]), k=(f,z)=>P.map(([r,t])=>at([mid[0]+(r-mid[0])*f,mid[1]+(t-mid[1])*f],z)), u=p=>{ const x=(p[0]*c+p[1]*q)/DK, y=(p[1]*c-p[0]*q)/DK; return sUV('roof',.035+(y+172)/330*.17,.2-(x-462)/250*.17); }; s.loft([k(.88,-30),k(1,-12),k(1,8),k(.74,40)],u,3); }
const SMAKE={ closed:s=>{ turn(s,[[.01,-14],...RIM],0,6.28318531,36,faceUV); boss(s); }, petal:null, hub:s=>{ turn(s,[[.01,-14],[196,-14],[204,0],[200,44]],0,6.28318531,18,faceUV); boss(s); }, blades:s=>{ for(let i=0;i<6;i++) blade(s,i*Math.PI/3); turn(s,[[452,-34],[500,-34],[508,-10],[500,24],[470,30]],0,6.28318531,36,(p)=>sUV('face',.5+p[0]/DK/1050,.5-p[1]/DK/1050)); } };
const sGeo=n=>shdGeo[n]||(shdGeo[n]=(()=>{ const s=solid(); if(/^petal/.test(n)){ const a=+n[5]*Math.PI/3, w=Math.PI/6-.02, prof=[[212,-14],...RIM.slice(0,-1),[212,57]]; turn(s,prof,a-w,a+w,6,faceUV,1); for(const e of [-1,1]){ const q=a+w*e, r=prof.map(([r,z])=>sp(Math.cos(q)*r,Math.sin(q)*r,z)); for(let j=1;j+1<r.length;j++) e>0?s.tri(r[0],r[j+1],r[j],backUV):s.tri(r[0],r[j],r[j+1],backUV); } } else SMAKE[n](s); return s.done(); })());
function shieldForm(lv){ const g=new THREE.Group(), x=sx(), add=(n,to=g)=>{ const o=inked(sGeo(n),shdMats()); to.add(o); return o; };
  if(lv!==1) add('closed');
  if(lv===1){ add('hub'); g.pet=[]; for(let i=0;i<6;i++){ const a=i*Math.PI/3, o=add('petal'+i); o.children[0].castShadow=i%2===0; g.pet.push([o,Math.cos(a),Math.sin(a)]); } g.fd=new THREE.Mesh(shdGeo.fd||(shdGeo.fd=new THREE.RingGeometry(.12,.3,36)),x.hot); g.add(g.fd); g.rg=new THREE.Mesh(shdGeo.rg||(shdGeo.rg=new THREE.TorusGeometry(.318,.006,6,40)),x.edge); g.add(g.rg); }
  if(lv===2){ g.wing=[-1,1].map(q=>{ const o=add('closed'); o.scale.setScalar(.7); return [o,q]; }); }
  if(lv===3){ g.saw=add('blades'); g.saw.position.z=-.012; g.rg=new THREE.Mesh(shdGeo.r3||(shdGeo.r3=new THREE.TorusGeometry(.334,.005,6,44)),x.edge); g.rg.position.z=.012; g.add(g.rg); }
  shieldPose(g,lv,0,0,0); return g; }
// open: 0 closed, 1 fully spread; fly: 0 at home, 1 in the air
function shieldPose(f,lv,open,fly,a){ if(lv===1){ const r=.016+.062*open; for(const [o,c,s] of f.pet) o.position.set(c*r,s*r,0); f.rg.scale.setScalar(1+r*3.1); f.fd.scale.setScalar(1+r*2); }
  if(lv===2) for(const [o,q] of f.wing){ o.position.set(q*(.262+.05*open-.02*fly),-.1*(1-fly)-.02*open,-.07-.02*open); o.rotation.set(0,q*.34*(1-fly),0); }
  if(lv===3){ f.saw.rotation.z=-a; f.saw.scale.setScalar(1+.05*open); } }
function shieldTop(){ const g=new THREE.Group(); g.lv=-1; g.form=lv=>{ if(g.lv===lv) return; if(g.f) g.remove(g.f); g.lv=lv; g.f=shieldForm(lv); g.add(g.f); }; g.form(0); return g; }
/* flight: winds up over the emitters, leaves flat and spinning, banks into each turn, and is caught with a bounce */
const shQ=[0,1,2,3].map(()=>new THREE.Quaternion()), shE=new THREE.Euler(0,0,0,'YXZ');
function shieldMove(t,p,k,d,T){ const D=t.disc, h=t.sh||(t.sh={f:0,a:0,w:0,v:0,y:0,sp:0,open:0,go:0,yaw:0,q:0,s:0,sv:0}), hot=mode==='play'&&near(t,t.R).length>0, n=Math.min(d,.034);
  const wind=!D&&hot?clamp(1-Math.max(0,t.cdT)/.5,0,1):0; h.w+=(wind-h.w)*damp(14,d);
  const [q0,q1,q2,q3]=shQ; q0.identity().slerp(cam.quaternion,portrait?.75:.7);
  if(D){ if(!h.go){ h.go=1; h.v=0; h.off=h.y; h.sp=16; } const w=D.from.clone().lerp(D.to,clamp(D.p,0,1)); { const c=clamp(D.p,0,1), O=[0,0,0]; if(D.e!==h.e0){ h.l0=h.e0?h.l1:O; h.e0=D.e; } h.l1=D.e?[D.e.ox||0,LOOK[D.e.k].k*.44,D.e.oz||0]:O; const l=(h.l0||O).map((q,i)=>q*(1-c)+h.l1[i]*c); w.x+=l[0]; w.z+=l[2]; w.y+=l[1]+Math.sin(c*Math.PI)*.2+(h.off||0)*k; } h.off=(h.off||0)*Math.exp(-8*d); h.y=0;
    p.position.set((w.x-t.x)/k,(w.y-t.h)/k,(w.z-t.z)/k); const yaw=Math.atan2(D.to.x-D.from.x,D.to.z-D.from.z), dy=Math.atan2(Math.sin(yaw-h.yaw),Math.cos(yaw-h.yaw)); h.yaw+=dy*damp(14,d); h.bank=(h.bank||0)+(clamp(dy,-1,1)*.7-(h.bank||0))*damp(12,d); if(D.e!==h.e){ if(h.e) h.hit=1; h.e=D.e; } h.hit=Math.max(0,(h.hit||0)-d*5);
    h.sp+=((D.e?25:19)-h.sp)*damp(9,d); if(t.last) beam(t.last,w,t.lv>2?'#8fe0ff':'#6fa8ff',t.lv>2?.03:.02,.2,.5,2.2); t.last=w; h.f+=(1-h.f)*damp(D.p>.6&&!D.e?0:20,d); if(!D.e&&D.p>.55) h.f+=(.25-h.f)*damp(10,d); }
  else { if(h.go){ h.go=0; h.e=h.e0=null; h.l0=null; h.v=-1.5; t.sv=(t.sv||0)-2.6; t.last=null; const c=peak(t,.98); burst(c.x,c.y-.2,c.z,'#9fd8ff',8,1.8); h.a%=6.28318531; }
    h.v+=(-150*h.y-15*h.v)*n; h.y+=h.v*n; h.f*=Math.exp(-9*d); h.bank=0; h.sp*=Math.exp(-7*d); p.position.set(0,t.y0+Math.sin(T*1.6+t.x)*.022+h.y-.07*ease(h.w),0); }
  // the emblem always comes to rest upright
  h.a+=h.sp*d; if(!D&&h.sp<7){ const r=Math.round(h.a/6.28318531)*6.28318531; h.a+=(r-h.a)*damp(9,d); if(h.sp<1) h.sp=0; }
  q1.setFromEuler(shE.set(-Math.PI/2+.3+.35*(h.hit||0),0,0)); shE.set(0,h.yaw,-(h.bank||0)); q2.setFromEuler(shE).multiply(q1); q0.multiply(q3.setFromEuler(shE.set(-.5*ease(h.w),Math.sin(T*.8+t.x)*.28*(1-h.w),0))).slerp(q2,h.f); p.quaternion.copy(q0).multiply(q3.setFromEuler(shE.set(0,0,h.a+(D?0:.5*ease(h.w)))));
  h.q+=d*(D?14:hot?1.6+7*h.w:.7); const want=D?(t.lv===1?.12:t.lv===2?.2:1):hot?.45+.55*h.w:.12+.1*Math.sin(T*1.8); h.sv+=((want-h.s)*190-h.sv*17)*n; h.s+=h.sv*n; shieldPose(p.f,p.lv,h.s,h.f,h.q);
  if(t.beam){ const on=D?0:1; t.beam.k=(t.beam.k??1)+(on-(t.beam.k??1))*damp(8,d); t.beam.visible=t.beam.k>.03; t.beam.scale.set(t.beam.k,1,t.beam.k); t.beam.rotation.y=T*.7; } }
/* what each level adds to the bunker */
PADC.shield='#5fdcff';
function shBeam(){ const m=new THREE.Mesh(shdGeo.beam||(shdGeo.beam=new THREE.CylinderGeometry(.2,.1,.2,6,1,true)),sx().field); m.position.y=.645; return m; }
function sideWalls(){ const s=solid(); for(const q of [-1,1]) for(const z of [-.24,0,.24]){ const w=.105, b=.014, P=(k,e)=>{ const lean=.09, y0=.03+k, y1=.33-k, X=y=>.62-lean*(y/.33)+e, r=[[X(y0),y0,-(w-k)],[X(y0),y0,w-k],[X(y1),y1,w-k],[X(y1),y1,-(w-k)]].map(([x,y,c])=>[q*x,y,z+c]); return q>0?r.reverse():r; }; s.loft([P(0,-.02),P(0,.012),P(b,.028)],(p)=>sUV('front',.418+(p[2]-z)/w*.074,.2-(p[1]-.18)/.15*.2),3); } return s.done(); }
function banners(){ const g=new THREE.Group(), x=sx(); for(const q of [-1,1]){ const b=new THREE.Group(), put=(geo,m,a,y,z)=>{ const o=new THREE.Mesh(geo,m); o.position.set(a,y,z); b.add(o); return o; }; put(new THREE.CylinderGeometry(.01,.013,.78,8),x.steel,0,.39,0); put(new THREE.SphereGeometry(.02,8,6),x.edge,0,.79,0); put(new THREE.CylinderGeometry(.007,.007,.22,6).rotateZ(Math.PI/2),x.steel,q*.1,.75,.0);
    const f=new THREE.PlaneGeometry(.19,.36,4,6), P=f.attributes.position; for(let i=0;i<P.count;i++){ const y=(.18-P.getY(i))/.36; P.setZ(i,Math.sin(y*5+P.getX(i)*8)*.022*y); if(y>.99) P.setY(i,P.getY(i)+(.06-Math.abs(P.getX(i))*.7)*-1+.03); } f.computeVertexNormals(); put(f,x.cloth,q*.11,.565,0); for(const e of [-1,1]) for(const z of [-1,1]){ const o=put(new THREE.BoxGeometry(.085,.022,.004),x.white,q*.11+e*.028,.585,z*.02); o.rotation.z=-e*.75; } b.position.set(q*.4,.02,-.47); g.add(b); } return g; }
function dressShd(g,i,t){ const L=[], put=o=>{ g.add(o); L.push(o); return o; }; if(i===0) put(inked(shdGeo.sw||(shdGeo.sw=sideWalls()),shdMats())); if(i===1) put(fuse('shban',banners)); return L; }
const miniDisc=()=>shdGeo.mini||(shdGeo.mini=(()=>{ const s=solid(); turn(s,[[.01,-14],[478,-22],[488,0],[426,26],[205,58],[.01,84]],0,6.28318531,16,faceUV); return s.done(); })());
{ const mk0=mk; mk=n=>n==='shield'?(()=>{ const g=inked(shdGeo.b||(shdGeo.b=bunker()),shdMats()); const e=fuse('shem',emitters), b=fuse('shsb',sandbags); for(const o of [e,b]) o.traverse(m=>m.castShadow=false); g.add(e,b); g.beam=shBeam(); g.add(g.beam); return g; })():n==='shieldTop'?shieldTop():mk0(n); }
const shdReady=shdMats().ready;
