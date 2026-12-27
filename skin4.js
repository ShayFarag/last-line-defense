/* ---------- the panther tower: one skinned body painted from its side, front, rear and top pictures ---------- */
let catGeo=null, catMat=null;
function blendPics(m){ m.onBeforeCompile=rbMats().onBeforeCompile; return m; }
function catMats(){ if(!catMat){ const map=rbTex(CAT.map,1), g=rbTex(CAT.glow,1); catMat=blendPics(new THREE.MeshStandardMaterial({map,roughness:.5,metalness:0,envMapIntensity:.45,color:'#d4d6f4',emissive:'#ffffff',emissiveMap:g,emissiveIntensity:2.6})); catMat.ready=Promise.all([map.ready,g.ready]); } return catMat; }
function catTop(){ if(!catGeo){ const q=catGeo=new THREE.BufferGeometry(), A=(k,a,z)=>q.setAttribute(k,new THREE.BufferAttribute(new Float32Array(a),z)), n=CAT.p.length/3, si=new Uint16Array(n*4), sw=new Float32Array(n*4); for(let i=0;i<n;i++) for(let j=0;j<2;j++){ si[i*4+j]=CAT.si[i*2+j]; sw[i*4+j]=CAT.sw[i*2+j]; }
    A('position',CAT.p,3); A('normal',CAT.n,3); A('uv',CAT.a,2); A('uvB',CAT.b,2); A('uvS',CAT.s,2); A('wt',CAT.w,3); q.setAttribute('skinIndex',new THREE.BufferAttribute(si,4)); q.setAttribute('skinWeight',new THREE.BufferAttribute(sw,4)); q.setIndex(CAT.i); q.setAttribute('aN',q.attributes.normal); }
  const g=new THREE.Group(), m=new THREE.SkinnedMesh(catGeo,catMats()), B={}, list=Object.keys(CAT.bones).map(n=>{ const b=new THREE.Bone(), [p,x,y,z]=CAT.bones[n]; B[n]=b; if(p){ const q=CAT.bones[p]; b.position.set(x-q[1],y-q[2],z-q[3]); B[p].add(b); } else { b.position.set(x,y,z); m.add(b); } b.p0=b.position.clone(); return b; });
  m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(list)); m.frustumCulled=false; m.castShadow=m.receiveShadow=true; g.add(m); const o=new THREE.SkinnedMesh(catGeo,inkMat.b||(inkMat.b=ink())); o.frustumCulled=false; o.bind(m.skeleton,m.bindMatrix); g.add(o); B.head.scale.setScalar(1.16); g.B=B; g.list=list; g.free=()=>m.skeleton.dispose(); return g; }
// what each level adds, in body units: spine crystals, shoulder blades, then a crown and hip blades
function catPart(kind){ const g=new THREE.Group(), M=catPart.m||(catPart.m={ dark:new THREE.MeshStandardMaterial({color:'#33343f',roughness:.4,metalness:.4}), gold:new THREE.MeshStandardMaterial({color:'#c08a4a',roughness:.35,metalness:.5}), lit:new THREE.MeshStandardMaterial({color:'#a06bff',emissive:'#8a4dff',emissiveIntensity:1.5}) });
  const add=(geo,m,p,r=[0,0,0],s=[1,1,1])=>{ const o=new THREE.Mesh(geo,M[m]); o.position.set(...p); o.rotation.set(...r); o.scale.set(...s); g.add(o); }, cone=(r,h,n=4)=>new THREE.ConeGeometry(r,h,n);
  if(kind==='spine1'||kind==='spine2') for(const [z,y,h] of kind==='spine1'?[[.31,.72,.15],[.19,.7,.19],[.06,.675,.17]]:[[-.07,.67,.16],[-.2,.67,.14],[-.31,.655,.11]]) add(cone(.03,h*.95),'dark',[0,y+.012,z],[-1.12,0,0],[.5,1,1]), add(cone(.016,h*.8),'lit',[0,y+.03,z-.004],[-1.12,0,0],[.6,1,1]);
  if(kind==='sideL'||kind==='sideR'){ const s=kind==='sideL'?-1:1; [[.3,.575,.24],[.2,.545,.19]].forEach(([z,y,h])=>{ add(cone(.045,h),'dark',[s*.165,y+.02,z-.03],[-1.15,0,-s*.5],[.45,1,1]); add(cone(.018,h*.85),'lit',[s*.18,y+.03,z-.034],[-1.15,0,-s*.5],[.5,1,1]); }); }
  if(kind==='crown') for(const s of [-1,1]){ add(cone(.026,.17),'gold',[s*.03,.745,.575],[-1.35,0,-s*.12],[.6,1,.8]); add(cone(.013,.13),'lit',[s*.031,.757,.575],[-1.35,0,-s*.12],[.6,1,.8]); }
  if(kind==='hipL'||kind==='hipR'){ const s=kind==='hipL'?-1:1; add(cone(.045,.2),'dark',[s*.155,.56,-.29],[-1.2,0,-s*.4],[.45,1,1]); add(cone(.018,.17),'lit',[s*.17,.572,-.294],[-1.2,0,-s*.4],[.5,1,1]); }
  return g; }
const CAT_UP=[[['chest','spine1']],[['fL','sideL'],['fR','sideR'],['root','spine2']],[['head','crown'],['hL','hipL'],['hR','hipR']]];
function dressCat(top,i){ return CAT_UP[i].map(([w,n])=>{ const o=fuse('cat'+n,()=>catPart(n)), b=CAT.bones[w]; o.position.set(-b[1],-b[2],-b[3]); top.B[w].add(o); return o; }); }
{ const mk0=mk; mk=n=>n==='hunter'?fuse('perch',()=>launchPad(1)):n==='hunterTop'?catTop():mk0(n); }
const catReady=catMats().ready;
/* ---------- panther motion: feet planted by two-bone reach, one continuous body path, nothing snaps ---------- */
const CATL=[['fL',-1],['fR',-1],['hL',1],['hR',1]], ease=a=>a*a*(3-2*a), damp=(r,d)=>1-Math.exp(-r*d);
const key=(a,K)=>{ let i=0; while(i<K.length-2&&a>K[i+1][0]) i++; const p=K[i],q=K[i+1],u=ease(clamp((a-p[0])/(q[0]-p[0]),0,1)); return p.slice(1).map((v,j)=>v+(q[j+1]-v)*u); };
const AIRF=[[0,-.35,-.75,.8],[.3,-1.0,-.1,.5],[.62,-1.2,.2,.1],[1,-.75,.1,-.2]], AIRH=[[0,.75,-.1,.1],[.3,1.05,-.35,.35],[.62,.35,.2,-.1],[1,-.45,.55,-.35]];
const BCKF=[[0,-1.0,.15,.05],[.35,-.75,-.55,.7],[.75,-.45,-.35,.45],[1,-.2,-.05,.05]], BCKH=[[0,-.35,.5,-.3],[.35,-.75,1.0,-.55],[.72,.35,.35,-.25],[1,.3,-.05,.05]];
// s: crouch, bend (spine), air 0..1, a (flight progress), ph/go (steps), hy/hx head, jaw, tail, t
function catPose(g,s){
  const B=g.B; reset(g); const br=Math.sin(s.t*1.9), rr=s.bend*.4, rc=-s.bend+br*.012*(1-s.air), sway=Math.sin(s.t*.7)*.008*(1-s.air);
  B.root.position.y-=s.crouch*(1-s.air)+(1-br)*.003; B.root.position.x+=sway; B.root.rotation.x=rr; B.chest.rotation.x=rc; B.chest.rotation.y=s.hy*.12;
  const rot=(q,y,z)=>[y*Math.cos(q)-z*Math.sin(q),y*Math.sin(q)+z*Math.cos(q)], R0=B.root.position, C=B.chest.p0;
  CATL.forEach(([n,sg],i)=>{ const f=n[0], side=n[1], A=B[n], K=B[f+'2'+side], F=B[f+'3'+side], front=f==='f', q=front?rr+rc:rr;
    let h; if(front){ const u=rot(rr+rc,A.p0.y,A.p0.z), c=rot(rr,C.y,C.z); h=[R0.y+c[0]+u[0],R0.z+c[1]+u[1]]; } else { const u=rot(rr,A.p0.y,A.p0.z); h=[R0.y+u[0],R0.z+u[1]]; }
    const base=front?[C.y,C.z]:[0,0], ty=B.root.p0.y+base[0]+A.p0.y+K.p0.y+F.p0.y, tz=B.root.p0.z+base[1]+A.p0.z+K.p0.z+F.p0.z+(front?-.075:.05);
    let w=(s.ph/6.2832+[0,.5,.25,.75][i])%1, lift=0, slide=0; if(w<.35){ lift=Math.sin(w/.35*Math.PI)*.055*s.go; slide=Math.sin((w/.35-.5)*Math.PI)*.03*s.go; } else slide=(1-2*(w-.35)/.65)*.03*s.go;
    const dy=ty+lift-h[0], dz=tz+slide-h[1], la=Math.hypot(K.p0.y,K.p0.z), lb=Math.hypot(F.p0.y,F.p0.z), D=Math.min(Math.hypot(dy,dz),(la+lb)*.998), m=legAng(dy,dz), k1=Math.acos(clamp((la*la+D*D-lb*lb)/(2*la*D),-1,1)), k2=Math.acos(clamp((lb*lb+D*D-la*la)/(2*lb*D),-1,1));
    const q1=legAng(K.p0.y,K.p0.z)-(m+sg*k1), q2=legAng(F.p0.y,F.p0.z)-(m-sg*k2), air=key(clamp(s.a+(side==='L'?1:-1)*(front?.07:-.1),0,1),s.back?(front?BCKF:BCKH):(front?AIRF:AIRH)), W=s.air, mixr=(x,y)=>x+(y-x)*W;
    A.rotation.x=mixr(q1-q,air[0]); K.rotation.x=mixr(q2-q1,air[1]); F.rotation.x=mixr(lift*3-q2,air[2]); A.rotation.z=(side==='L'?-1:1)*(front?.05:.09)*W;
    if(front&&s.sw>0&&s.sw<1&&side===s.ss){ const u=s.sw, up=u<.4?ease(u/.4):Math.max(0,1-ease((u-.4)/.28)), dn=u<.4?0:Math.sin(clamp((u-.4)/.6,0,1)*Math.PI), z=side==='L'?-1:1; A.rotation.x+=-1.5*up-.55*dn; K.rotation.x+=-.75*up+.25*dn; F.rotation.x+=.7*up-.5*dn; A.rotation.z+=z*(.55*up-.35*dn); B.chest.rotation.y+=z*(.22*up-.28*dn); } });
  B.neck.rotation.x=.24*(1-s.air)+s.hx*.6-rc*.6-rr*.5; B.neck.rotation.y=s.hy*.45; B.head.rotation.x=-.12*(1-s.air)+s.hx*.4-rc*.3; B.head.rotation.y=s.hy*.45; B.jaw.rotation.x=.04+s.jaw*.55;
  B.tail.rotation.x=-.12-s.air*.55+s.tl; B.tail.rotation.y=.2*Math.sin(s.t*1.1)+s.ty; B.tail2.rotation.x=.2+.1*Math.sin(s.t*1.3)-s.tl*.6; B.tail2.rotation.y=.32*Math.sin(s.t*1.1-.9)+s.ty*1.2; }
const catIdle=(m,t,al)=>catPose(m,{crouch:.02+.03*al,bend:.02,air:0,a:0,ph:0,go:0,hy:0,hx:0,jaw:0,tl:0,ty:0,t});
function catDraw(t,p,d,k,T){
  const home=V(t.x,t.h+t.y0*k,t.z); let c=t.cat; if(!c||c.x!==t.x||c.z!==t.z) c=t.cat={x:t.x,z:t.z,w:home.clone(),yaw:t.ty,pit:0,air:0,a:0,cr:.03,cv:0,bend:.02,ph:0,go:0,hy:0,hx:0,jaw:0,tl:0,ty:0,al:0,yv:0,sw:1,ss:'R',back:false,hold:null,fly:null,L:null};
  const L=t.leap; if(L&&L!==c.L){ c.L=L; const down=c.fly&&!c.fly.home; if(down){ c.w.copy(c.fly.L.at); c.cv+=3.4; c.sw=0; c.ss=c.ss==='R'?'L':'R'; }
    if(L.back){ c.fly=null; c.hold={q:0,T:down?.42:.12}; } else { c.a=0; c.back=false; if(down){ c.fly=null; c.hold={q:0,T:.4,wait:L}; } else { c.hold=null; c.fly={from:c.w.clone(),L,q:0}; } } }
  if(c.hold){ const H=c.hold; H.q+=d; if(H.wait){ if(H.wait.p>=0){ c.hold=null; c.fly={from:c.w.clone(),L:H.wait,q:0}; } } else if(H.q>=H.T){ const from=c.w.clone(), D=Math.hypot(from.x-home.x,from.z-home.z); c.hold=null; c.back=D>.25; c.a=0; c.fly={from,home:true,q:0,T:clamp(.4+.09*D,.46,.66),yaw:D>.25?Math.atan2(from.x-home.x,from.z-home.z):c.yaw}; } }
  const n=first(near(t,t.R))||near(t,t.R*1.4)[0], old=c.w.clone(); let want=c.yaw, fly=c.fly, pitch=0; const on=!!c.hold, loadUp=t.load>0;
  if(fly){ fly.q=fly.home?fly.q+d/fly.T:Math.max(fly.q,clamp(fly.L.p,0,1)); const a=clamp(fly.q,0,1), to=fly.home?home.clone():fly.L.at.clone(); const dx=to.x-fly.from.x, dz=to.z-fly.from.z, D=Math.hypot(dx,dz);
    if(fly.home) want=fly.yaw; else if(D>.12) want=Math.atan2(dx,dz);
    const e=fly.home?.3*a+.7*ease(a):.72*a+.28*a*a; c.w.lerpVectors(fly.from,to,e); c.w.y+=4*e*(1-e)*(fly.home?.2+.13*D:.5+.17*D); c.a+=(a-c.a)*damp(20,d);
    if(d>0){ const vy=(c.w.y-old.y)/d, vh=Math.hypot(c.w.x-old.x,c.w.z-old.z)/d; pitch=fly.home?-.42*Math.sin(Math.min(1,a*1.25)*Math.PI):-clamp(Math.atan2(vy,vh+1),-.75,.75)*.75; }
    if(fly.home&&a>=1){ c.fly=null; c.w.copy(home); c.cv=1.5; } }
  else if(on){ if(c.hold.wait){ const p=c.hold.wait.at, x=p.x-c.w.x, z=p.z-c.w.z; if(Math.hypot(x,z)>.2) want=Math.atan2(x,z); } pitch=.05; }
  else { c.w.copy(home); const q=loadUp?t.spot:n; if(q) want=Math.atan2(q.x+(q.ox||0)-t.x,q.z+(q.oz||0)-t.z); }
  const air=c.fly?1:0, dy=wrap(want-c.yaw), soon=!air&&!on&&t.busy<=0&&loadUp;
  let turn=0; { const f=air||on?13:9, h=Math.min(d,.034)/2; let y=dy; for(let i=0;i<2;i++){ c.yv+=(y*f*f-2*f*c.yv)*h; if(!air) c.yv=clamp(c.yv,-6,6); const q=c.yv*h; y-=q; turn+=q; } } c.yaw=wrap(c.yaw+turn); t.ty=want;
  const rate=d>0?Math.abs(turn)/d:0; c.go+=((air||on?0:clamp(rate*.8,0,1))-c.go)*damp(8,d); c.ph+=d*(5+rate*2.2)*(c.go>.02?1:0);
  c.air+=(air-c.air)*damp(air?16:20,d); c.pit+=(pitch-c.pit)*damp(13,d); c.al+=((n?1:0)-c.al)*damp(3,d); if(c.sw<1) c.sw=Math.min(1,c.sw+d/.3);
  { const g=on?(c.hold.q>c.hold.T-.12?.15:.12):soon?.15:.022+.03*c.al, h=Math.min(d,.034)/2; for(let i=0;i<2;i++){ c.cv+=((g-c.cr)*170-c.cv*18)*h; c.cr=clamp(c.cr+c.cv*h,-.01,.18); } }
  const bt=air?(c.back?-.12:key(clamp(c.a,0,1),[[0,.12],[.4,.2],[.75,-.05],[1,-.22]])[0]):on?-.2:soon?-.1:.02; c.bend+=(bt-c.bend)*damp(13,d);
  const look=air||on?0:n?clamp(dy,-1,1):Math.sin(T*.45+t.z)*.6, nod=on?.75*Math.sin(clamp(c.hold.q/c.hold.T,0,1)*Math.PI):0; c.hy+=(look-c.hy)*damp(6,d); c.hx+=((air?-c.pit*.8:on?.35+nod:n?.1:-.05)-c.hx)*damp(on?20:8,d);
  const bite=on?(c.hold.q<c.hold.T*.55?1:.1):c.fly&&!c.fly.home&&c.a>.3?.9:0; c.jaw+=((bite||(soon?.25:.05*c.al))-c.jaw)*damp(20,d); c.tl+=((air?-c.pit*.7:soon||on?.18:0)-c.tl)*damp(7,d); c.ty+=(clamp(-turn/(d||1)*.12,-.6,.6)-c.ty)*damp(6,d);
  p.position.set((c.w.x-t.x)/k,(c.w.y-t.h)/k,(c.w.z-t.z)/k); p.rotation.set(c.pit,c.yaw,clamp(-turn/(d||1)*.03,-.15,.15)*c.air,'YXZ'); catPose(p,{crouch:c.cr,bend:c.bend,air:c.air,a:c.a,back:c.back,ph:c.ph,go:c.go,hy:c.hy,hx:c.hx,jaw:c.jaw,tl:c.tl,ty:c.ty,sw:c.sw,ss:c.ss,t:T+t.x}); }
