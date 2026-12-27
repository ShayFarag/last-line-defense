const $=i=>document.getElementById(i), rnd=(a=1,b=0)=>b+Math.random()*(a-b), V=(x,y,z)=>new THREE.Vector3(x,y,z), clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const KEYS=Object.keys(TOWERS), COIN='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#ffc928"/><circle cx="12" cy="12" r="6" fill="none" stroke="#a86b00" stroke-width="2.5"/></svg>';
let hero=null, vil=null, heroSel=false, rally=-9;
const GEM='<svg viewBox="0 0 24 24"><path fill="#3fd0c4" stroke="#14605c" stroke-width="1.500" stroke-linejoin="round" d="M6 3h12l4 6-10 12L2 9Z"/><path fill="#a8fff2" d="M6.500 4.500 4 9h5l2-4.500zM10.500 9h7l-5.500 8z" opacity=".75"/></svg>';
function loadVil(){ vil={gem:0}; for(const k in VILLAGE) vil[k]=1; try{ const o=JSON.parse(localStorage.getItem('island-td-vil'))||{}; for(const k in vil) if(Number.isFinite(o[k])) vil[k]=k==='gem'?Math.max(0,Math.floor(o[k])):clamp(Math.floor(o[k]),1,VIL_MAX); }catch(e){} }
const saveVil=()=>{ try{ localStorage.setItem('island-td-vil',JSON.stringify(vil)); }catch(e){} };
const boost=(k,p)=>1+p*((vil?.[k]||1)-1);
let ren,scene,cam,sun,ov,cx,W=1,H=1,portrait=false,viewH=1;

/* ---------- route ---------- */
const SEG=[], SEG2=[]; let LEN=0; // SEG2: the way from a second gate, where the arena has one
const leg=(W,L)=>{ let n=L.length=0; for(let i=1;i<W.length;i++){ const [x,z]=W[i-1],[X,Z]=W[i],l=Math.abs(X-x)+Math.abs(Z-z); L.push({x,z,dx:(X-x)/l,dz:(Z-z)/l,l,s:n}); n+=l; } return n; };
function route(){ LEN=leg(WAY,SEG); leg(ARENA.way2||[],SEG2); } route();
const sameWay=(s,w,S2,w2)=>(w||0)===(w2||0)||(s>ARENA.join&&S2>ARENA.join), gates=()=>[WAY[0],...(ARENA.way2?[ARENA.way2[0]]:[])];
function at(s,lane=0,w=0){ s=clamp(s,0,LEN-.001); const L=w&&SEG2.length?SEG2:SEG, g=L.find(g=>s<g.s+g.l)||L[L.length-1],d=s-g.s; return {x:g.x+g.dx*d-g.dz*lane,z:g.z+g.dz*d+g.dx*lane,a:Math.atan2(g.dx,g.dz)}; }
const ROAD=new Set();
const isRoof=(c,r)=>ROOFS.some(q=>q[0]===c&&q[1]===r), roofAt=(c,r)=>S.roofs.find(q=>q.c===c&&q.r===r), openRoof=(c,r)=>!!roofAt(c,r)?.open, drawRoofs=()=>[...ROOFS].sort(()=>Math.random()-.5).slice(0,2).map(([c,r])=>({c,r,open:false}));
const BLOCK=new Set(), WET=new Set(), wet=(x,z)=>WET.size>0&&WET.has(Math.round(x)+','+Math.round(z))&&!ROAD.has(Math.round(x)+','+Math.round(z));
function cells(){ ROAD.clear(); gates().forEach((_,w)=>{ for(let s=0;s<LEN;s+=.25){ const p=at(s,0,w); ROAD.add(Math.round(p.x)+','+Math.round(p.z)); } }); ROAD.add(END.join()); WET.clear(); ARENA.water.forEach(c=>WET.add(c.join())); BLOCK.clear(); [...ROAD,...WET,...(ARENA.block||[]).map(String),...ROOFS.map(String),...DECOR.tree.map(String),...DECOR.rock.map(String)].forEach(c=>BLOCK.add(c)); } cells();

/* ---------- state ---------- */
let S, foes=[], towers=[], sols=[], later=[], queue=[], floats=[], shots=[];
let mode='menu', moving=null, camOpen=false, hoverPC=matchMedia('(hover:hover) and (pointer:fine)').matches, paused=false, speed=1, pick=null, sel=null, cell=null, hover=null, saved=null, time=0, shake=0, icons={};
const fresh=()=>({wave:1,gold:START_GOLD,lives:START_LIVES+3*((vil?.home||1)-1),max:START_LIVES+3*((vil?.home||1)-1),run:false,endless:false,spawnT:0,roofs:drawRoofs()});
S=fresh();

const D=()=>D.o||(D.o=new THREE.Object3D()), COL=()=>COL.c||(COL.c=new THREE.Color());
const rings=[]; function ring(x,z,r,c){ let m=rings.find(m=>!m.visible); if(!m){ if(rings.length>14) return; m=new THREE.Mesh(new THREE.RingGeometry(.955,1,64),new THREE.MeshBasicMaterial({transparent:true,depthWrite:false})); m.rotation.x=-R; scene.add(m); rings.push(m); } m.visible=true; m.position.set(x,.05,z); m.material.color.set(c); m.t=0; m.r=r; }
const say=(x,y,z,t,c='#fff')=>{ if(floats.length<40) floats.push({x,y,z,t,c,l:.9}); };
setInterval(()=>{ try{ score(S.run&&mode==='play',mode==='play'&&foes.some(e=>e.boss&&!e.dead),paused||document.hidden); }catch(e){} },150);

// how each creature is drawn: scale, chest height, stride length, gait
const LOOK={ blob:{k:1.3,h:.58,st:1.02,go:'walk',m:{duty:.6,lean:.16}}, run:{k:1.24,h:.56,st:1.75,go:'walk',m:{duty:.34,lean:.62,run:1,hold:'swing'}}, tank:{k:1.32,h:.54,st:.86,go:'walk',m:{duty:.64,lean:.14,heavy:.7,hold:'shield'}}, fly:{k:1.14,h:.56,go:'fly'}, king:{k:1.9,h:.64,st:1.42,go:'walk',m:{duty:.64,lean:.22,heavy:1,hold:'swing'}}, core:{k:1.75,h:.72,st:1.72,go:'walk',m:{duty:.62,lean:.08,heavy:.2,hold:'staff'}}, deep:{k:1.9,h:.64,st:1.42,go:'walk',m:{duty:.64,lean:.16,heavy:1,hold:'swing'}}, loco:{k:1.9,h:.64,st:1.42,go:'walk',m:{duty:.64,lean:.2,heavy:1,hold:'swing'}} };
for(const k in LOOK){ LOOK[k].k*=FOE_SIZE; if(LOOK[k].st) LOOK[k].st*=FOE_SIZE; }
const TOPY={hammer:1.14,laser:.36,hunter:.655,web:.655,shield:.98}, drop=o=>{ scene.remove(o.g); o.g.free?.(); o.top?.free?.(); };
const CATK=1.02, BOT=1.34; // robot scale
function poseBot(m,t){ const B=m.B; reset(m); const w=Math.sin(t*1.9)*.05; B.legL.rotation.x=.12+w; B.legR.rotation.x=-.16-w; B.shinL.rotation.x=.42; B.shinR.rotation.x=.62+w; B.footL.rotation.x=.5; B.footR.rotation.x=.45; B.legL.rotation.z=-.07; B.legR.rotation.z=.07; B.head.rotation.x=.06; }
// bolt the visible upgrade parts of a path onto a tower; returns what was added so it can be taken off again
function dress(k,lv,path,g,top){ const L=[]; if(k==='hammer'){ g.coil.visible=!lv; top.form(lv||0); } if(k==='shield') top.form(lv||0); if(lv&&path) for(let i=0;i<lv;i++){ if(k==='hunter') L.push(...dressCat(top,i)); if(k==='web') L.push(...dressSpi(top,i)); if(PADC[k]){ const o=fuse('pad'+k+i,()=>padPart(k,i)); g.add(o); L.push(o); } if(k==='hammer'){ L.push(...dressHam(g,top,i)); continue; } if(k==='shield'){ L.push(...dressShd(g,i)); continue; } for(const [w,n] of UP[k][path][i]){ if(k==='laser'&&!i&&w!=='g'){ if(w==='chest') L.push(...dressBot(top)); continue; } if(k==='hunter'||k==='web'||w==='g'&&k==='laser') continue; const o=mk(n); let to=w==='g'||w==='orbit'?g:top; if(top.B&&w!=='g'&&w!=='orbit'){ to=top.B[w]; const b=CRE[k+'Top'].bones[w]; o.position.set(-b[1],-b[2],-b[3]); } if(w==='orbit'){ o.position.y=1.05; o.orbit=1; } to.add(o); L.push(o); } } return L; }
const GROW=.13, ARM=1.22, armLen=t=>(t.lv>=2?.58:.43)*ARM;
function mkTop(k){ const m=mk(k+'Top'); m.position.y=TOPY[k]; if(k==='web') spiStill(m); if(k==='hammer'){ m.scale.setScalar(1.22); } if(k==='hunter'){ m.scale.setScalar(CATK); catIdle(m,1,0); } if(k==='laser'){ m.scale.setScalar(BOT); poseRobot(m.bot,1,{R:{k:1,kick:0,to:V(.25,-.05,1)}}); } return m; }

/* ---------- combat ---------- */
const GIB={blob:['#8d8f9c','#2f8a80','#46434e'],run:['#2f9a7c','#46434e','#b9ff4d'],tank:['#6f8a94','#2f7a80','#46434e'],fly:['#d8d2c2','#e0a030','#46434e'],king:['#a8483c','#ff9a3a','#46434e'],core:['#5a4680','#b56bff','#2f2c38'],deep:['#2f4a68','#c9a94e','#3fd6cf'],loco:['#2c4a3c','#c79a45','#ff9a3a']};
// a damped spring used for squash and stretch: positive is squashed
const spring=(o,d,rest=0)=>{ for(let i=0;i<2;i++){ const h=Math.min(d,.05)/2; o.sv=(o.sv||0)+(-330*((o.sp||0)-rest)-17*(o.sv||0))*h; o.sp=clamp((o.sp||0)+o.sv*h,-.28,.34); } return o.sp; };
const alive=e=>!e.dead, body=e=>V(e.x+(e.ox||0),LOOK[e.k].h*LOOK[e.k].k+(e.fly?.42:0)-.08,e.z+(e.oz||0)), d2=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const near=(t,r)=>foes.filter(e=>alive(e)&&e.s>.3&&d2(e,t)<=r+e.size*.12&&!(e.fog>0&&d2(e,t)>POWER.sight)&&(!TOWERS[t.k]||TOWERS[t.k].air||t.hi||!e.fly));
const first=l=>l.reduce((a,b)=>!a||b.s>a.s?b:a,null);
function spawn(k,s=0,w=0){
  const early=FOES[k].boss&&S.wave===5, f=early?{...FOES[k],...EARLY,hp:FOES[k].first,early}:FOES[k], g=mk(k), e={k,...f,rage:0,line:f.rage,hp:f.hp*hpMul(S.wave),s,w,lane:f.boss?0:rnd(.2,-.2),slow:0,slowT:0,stun:0,mark:0,atk:0,ph:rnd(6),hitT:0,g};
  e.max=e.hp; e.gold=Math.round(f.gold*(S.wave>10?.6:1)); e.vis=LOOK[k].k*rnd(1.08,.94); g.scale.setScalar(e.vis); g.rotation.order='YXZ'; e.go=1; scene.add(g); foes.push(e); place(e); smoke(e.x,.3,e.z,3,.4,'#3a1458',.5); if(!f.boss&&Math.random()<.4) snd('growl',-.6);
  if(f.boss){ bossCard(e); lens(.13,1.1); snd('boss'); shake=.6; for(let i=0;i<3;i++) strike(rnd(.4,-.4),gates()[w][1]+rnd(.4,-.4)); }
  return e;
}
function place(e){ const p=at(e.s,e.lane,e.w); const q=e.x==null?1:.14; e.x=q===1?p.x:e.x+(p.x-e.x)*q; e.z=q===1?p.z:e.z+(p.z-e.z)*q; let da=p.a-(e.a??p.a); da=Math.atan2(Math.sin(da),Math.cos(da)); e.a=(e.a??p.a)+da*.12; }
function hurt(e,n,type='hit',pierce=false){
  if(e.dead) return; if(e.immune===type){ if(time-(e.im||-9)>2){ e.im=time; say(e.x,1.4,e.z,'חסין','#ffe36b'); } return; }
  if(e.ward>0){ e.ward-=n; if(n>6){ e.hitT=.1; snd('hit',e.x/CX-1,.5); } if(e.ward<=0) wardBreak(e); return; }
  if(e.armor&&!pierce) n*=1-e.armor; e.hp-=n; if(e.hitT<=0&&(n>4||type==='bolt')) e.sv=(e.sv||0)+(e.boss?1.6:3.6); if(n>6){ e.hitT=.16; snd('hit',e.x/CX-1,.6); }
  if(e.boss&&!e.rage&&e.hp<e.max/2&&e.hp>0){ e.rage=true; e.pw=.6; if(e.k!=='core'||e.early) e.spd*=e.early?1.35:1.25; banner(e.early?'הזעם התעורר':e.name+' זועם',e.early?'קורא לתגבורת':e.line); snd('boss'); shake=.4; for(let i=0;i<5;i++) spawn(e.early?'blob':'run',Math.max(.3,e.s-.3-i*.25),e.w); }
  if(e.hp<=0) kill(e,true);
}
function kill(e,pay){ if(pay&&e.early) rift(e); e.fog=e.dash=e.cast=0; e.dead=pay?1.5:.05; e.blk=null; e.side=Math.random()<.5?-1:1; if(!pay) return; S.gold+=e.gold; S.kills=(S.kills||0)+1; say(e.x,e.boss?1.8:1,e.z,'+'+e.gold,'#ffd84d'); if(e.flee){ snd('boss',e.x/CX-1); shake=.4; hud(); return; } const b=body(e),x=e.x/CX-1; ichor(b.x,b.y,b.z,e.boss?60:10,e.boss?3.5:1.8); later.push([e.boss?.5:.24,()=>blast(e.x,b.y*.8,e.z,GIB[e.k],e.boss?2.2:.85+.25*e.size)]); snd(e.k==='fly'?'flydie':'pop',x); if(e.zapT>0) smoke(b.x,b.y,b.z,4,.35,'#2a2c33',.5,.35); if(e.boss){ shake=.6; snd('boss',x); smoke(b.x,.4,b.z,14,1.1,'#241a1c',.6,1.2); } hud(); }
// a boss in wave 5 does not fall: it slips away through a rift and comes back stronger in wave 10
function rift(e){ e.flee=true; banner(e.name+' נסוג','הוא יחזור חזק יותר בגל 10'); ring(e.x,e.z,1.5,'#b56bff'); flash(e.x,1,e.z,'#a45cff',14); for(let i=0;i<26;i++){ const a=i*.483, q=1.1; part({x:e.x+Math.cos(a)*q,y:rnd(1.2,.05),z:e.z+Math.sin(a)*q,vx:-Math.sin(a)*1.6-Math.cos(a)*.9,vy:.35,vz:Math.cos(a)*1.6-Math.sin(a)*.9,t:rnd(1.1,.6),c:rgb(i%2?'#a45cff':'#5a2a9a',1),add:0,a:.8,s0:.34,s1:.08}); } }
/* ---------- what each boss does once it is angry: a second of warning, then the power ---------- */
const bossAct={
  king(e){ shake=.5; snd('thunder',e.x/CX-1,.9); ring(e.x,e.z,POWER.slam,'#ff9a3a'); ring(e.x,e.z,POWER.slam*.6,'#ffd9a0'); crack(e.x,e.z,1.7); shards(e.x,.1,e.z,['#5d636f','#8b9099','#a8483c'],14,1.2); smoke(e.x,.05,e.z,8,.35,'#8f877d',.5,1.8); let n=0; towers.forEach(t=>{ if(t.busy<=0&&d2(e,t)<=POWER.slam+.2){ t.numb=POWER.numb; t.on=[]; t.link=[]; n++; say(t.x,1.4+t.h,t.z,'משותק','#ffc27a'); } }); },
  deep(e){ e.fog=POWER.fog; snd('jet',e.x/CX-1); ring(e.x,e.z,POWER.sight,'#8fe6e0'); },
  loco(e){ e.dash=POWER.dash; snd('boss',e.x/CX-1); smoke(e.x,1.5,e.z,8,.5,'#e8e4da',.7,.8); shake=.3; },
  core(e){ e.ward=e.ward0=e.max*POWER.ward; snd('up'); ring(e.x,e.z,1.3,'#c58bff'); flash(e.x,1,e.z,'#b56bff',12); }
};
function wardBreak(e){ e.ward=0; e.stun=1.3; e.spd*=1.5; banner('המגן נשבר','עכשיו הוא רץ'); snd('boss'); shake=.4; ring(e.x,e.z,1.6,'#c58bff'); burst(e.x,1,e.z,'#c58bff',22,3.4); }
function bossStep(e,dt){ if(!e.rage||e.early) return false; if(e.fog>0) e.fog-=dt; if(e.dash>0){ e.dash-=dt; if(e.blk){ e.dash=0; e.stun=1.2; e.blk.hp-=70; shake=.4; snd('thunder',e.x/CX-1,.6); burst(e.blk.x,.6,e.blk.z,'#ffc070',16,3); say(e.x,1.8,e.z,'נעצר','#ffe36b'); } }
  if(e.cast>0){ const was=e.cast; e.cast-=dt; if(was>.32&&e.cast<=.32) bossAct[e.k](e); return true; } e.pw-=dt; if(e.pw<=0&&!(e.stun>0)&&!(e.blk&&e.k==='loco')){ e.cast=1; e.pw=e.every; } return false; }
function slow(e,pct,t){ if(e.immune==='web'){ hurt(e,0,'web'); return false; } e.slow=Math.max(e.slowT>0?e.slow:0,pct); e.slowT=t; return true; }
const lvD=t=>LEVEL_DMG[t.lv]*TOWERS[t.k].dmg*boost(t.k,.08)*(time<rally?1.35:1), peak=(t,y)=>V(t.x,y*TOWER_SIZE+(t.h||0),t.z), size0=t=>TOWER_SIZE*(1+GROW*t.lv*(t.k==='hammer'?.25:t.k==='shield'?.35:1));

const FIRE={
  laser(t){ if(t.raise<1||!botAim(t)) return false; const n=lvD(t); t.anim=1; snd('laser',t.x/CX-1); t.hold=.32;
    if(t.lv>=1) [0,1].forEach(h=>{ t.kick[h]=1; zap(t,t.tgs[h],n*.85,t.hi,h); }); else { t.kick[t.hand]=1; zap(t,t.tgs[t.hand],n,t.hi,t.hand); } if(t.lv>=2) missile(t,t.tgs?.[0],n); return true; },
  hunter(t){ if(!near(t,t.R).length) return false; t.left=t.lv>2?2:1; readyLeap(t); return true; },
  web(t){ const l=near(t,t.R); const e=l.filter(e=>e.immune!=='web').sort((a,b)=>(a.slowT>0)-(b.slowT>0)||b.s-a.s)[0]||first(l); if(!e) return false; aim(t,e); t.anim=1; snd('web'); const g=mk('silk'); scene.add(g); shots.push({g,e,t,p:0,a:V(t.x+Math.sin(t.ty)*.42*size0(t),t.h+.99*size0(t),t.z+Math.cos(t.ty)*.42*size0(t))}); return true; }
};
// shoulder rockets: kicked out of the tube, then the motor lights, they turn onto the target, accelerate and burst
let rockets=[];
function missile(t,e,n){ if(!e||!alive(e)) return; const m=t.lv>=3?2:1; for(let i=0;i<m;i++) later.push([.1+.2*i,()=>{ if(!towers.includes(t)) return; const s=t.tube=t.tube===1?-1:1, a=t.top.localToWorld(V(s*(PODS.x+(i?.046:-.046)),PODS.y[m>1&&i?1:0],PODS.z+.2)), g=mk('rocket'), T=m>1&&i&&near(t,t.R).filter(o=>o!==e)[0]||e, y=t.top.rotation.y; g.position.copy(a); scene.add(g);
  const v=V(Math.sin(y),.75,Math.cos(y)).normalize(); rockets.push({g,e:T,b:body(T),v,sp:2.2,t:0,n:n*.5}); smoke(a.x,a.y,a.z,3,.2,'#e4e0d8',.3,.6); flash(a.x,a.y,a.z,'#ffb060',5); snd('jet',t.x/CX-1); }]); }
function rocketStep(dt){ for(const r of rockets){ if(alive(r.e)) r.b=body(r.e); const p=r.g.position; r.t+=dt; const lit=r.t>.1, to=r.b.clone().sub(p), far=to.length(), go=(lit?r.sp=Math.min(13,r.sp+30*dt):r.sp)*dt;
    if(lit) r.v.lerp(to.normalize(),Math.min(1,dt*(5+r.t*34))).normalize(); r.g.quaternion.setFromUnitVectors(V(0,0,1),r.v);
    if(lit&&(far<go+.16||r.t>1.6)){ r.done=true; drop(r); const x=r.b.x,z=r.b.z; boom(x,Math.max(.25,r.b.y*.8),z,1); foes.forEach(o=>{ if(alive(o)&&Math.hypot(o.x-x,o.z-z)<1.05) hurt(o,r.n,'laser'); }); continue; }
    const q=p.clone(); p.addScaledVector(r.v,go); if(!lit) continue; const k=Math.max(1,Math.ceil(go/.13)); for(let i=0;i<k;i++){ const c=q.clone().lerp(p,i/k).addScaledVector(r.v,-.24); part({x:c.x+rnd(.03,-.03),y:c.y+rnd(.03,-.03),z:c.z+rnd(.03,-.03),vx:rnd(.12,-.12),vy:rnd(.3,.02),vz:rnd(.12,-.12),drag:.96,t:rnd(.5,.28),c:rgb(i%2?'#f2eee6':'#d6d0ca',1),add:0,a:.5,s0:.07,s1:.2}); }
    const c=p.clone().addScaledVector(r.v,-.26); part({x:c.x,y:c.y,z:c.z,t:.07,c:rgb('#fff0b0',3.2),s0:.34,s1:.2}); for(let i=0;i<2;i++) part({x:c.x,y:c.y,z:c.z,vx:-r.v.x*3+rnd(.3,-.3),vy:-r.v.y*3+rnd(.3,-.3),vz:-r.v.z*3+rnd(.3,-.3),t:rnd(.16,.08),c:rgb(i?'#ff7a1f':'#ffc040',1.4),add:0,a:1,s0:.2,s1:.05});
  } rockets=rockets.filter(r=>!r.done); }
function zap(t,e,n,pierce,hand){ const a=V(t.x,1,t.z); const b=body(e), hit=b.clone(); hurt(e,n,'laser',pierce); if(t.fx.length<8) t.fx.push({b,hit,pierce:pierce&&t.focus>0,hand}); }
// the beam is drawn from wherever the hand really is
function shotFx(t,a,{b,hit:h,pierce}){ const v=b.clone().sub(a).normalize(); beam(a,b,'#7fe0ff',.013+.004*t.lv,pierce?.13:.28,.8,pierce?1.5:2); burst(h.x,h.y,h.z,'#bdf0ff',pierce?3:12,2.6); smoke(h.x,h.y,h.z,pierce?1:2,.22,'#26221f',.4,.3); flash(h.x,h.y+.2,h.z,'#8fe2ff',pierce?3:6); part({x:a.x+v.x*.05,y:a.y,z:a.z+v.z*.05,t:.13,c:rgb('#a6ecff',7),s0:.42,s1:.15}); }
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)), camYaw=()=>{ const v=V(0,0,1).applyQuaternion(cam.quaternion); return Math.atan2(v.x,v.z); };
// The robot stands side-on to its target, chest towards the camera, so the raised arm is always in view.
function botAim(t){ const l=near(t,t.R).sort((a,b)=>b.s-a.s); if(!l.length) return false; const p=l[0], C=camYaw(), ang=e=>Math.atan2(e.x-t.x,e.z-t.z), best=c=>c.reduce((a,b)=>Math.abs(wrap(b-C))<Math.abs(wrap(a-C))?b:a), side=(e,y)=>Math.sin(ang(e)-y);
  if(t.lv>=1){ const q=l.reduce((a,b)=>d2(b,p)>d2(a,p)?b:a,p), gap=wrap(ang(q)-ang(p)), mid=ang(p)+gap/2; t.ty=Math.abs(gap)>1.6?best([mid,mid+Math.PI]):best([mid-1,mid+1]); t.tgs=side(p,t.ty)>side(q,t.ty)?[q,p]:[p,q]; t.arms=[1,1]; }
  else { const a=ang(p); t.ty=t.lv<1?a-1.2:best([a-1.2,a+1.2]); t.hand=t.lv<1||side(p,t.ty)>0?1:0; t.tgs=[p,p]; t.arms=t.hand?[0,1]:[1,0]; } return true; }
function aim(t,e){ t.ty=Math.atan2(e.x-t.x,e.z-t.z); }

const ABIL={
  hammer(t){ t.over=3; shake=.45; const L=near(t,t.R*1.25).slice(0,6); L.forEach((e,i)=>later.push([i*.12,()=>{ strike(e.x,e.z,.3,1.7); e.strk=.2; snd('thunder',e.x/CX-1); if(e.immune!=='bolt'&&alive(e)){ hurt(e,lvD(t)*3,'bolt'); e.stun=Math.max(e.stun,.5); } }])); if(!L.length) { strike(t.x+rnd(1,-1),t.z+rnd(1,-1),.05,1.7); snd('thunder',t.x/CX-1); } },
  laser(t){ t.focus=3; t.tick=0; },
  hunter(t){ if(!near(t,t.R).length){ t.abT=1; return say(t.x,1.2,t.z,'אין טרף בטווח','#ffb46a'); } t.left=5; t.wild=true; if(!t.leap&&!t.load) readyLeap(t); },
  web(t){ near(t,t.R).forEach(e=>{ if(slow(e,.5,3)) e.stun=Math.max(e.stun,1.5); for(let i=0;i<3;i++) beam(peak(t,.6),body(e).add(V(rnd(.25,-.25),rnd(.25,-.25),rnd(.25,-.25))),'#c4ccd2',.012,.7,.18,1.6); }); ring(t.x,t.z,t.R,'#ffffff'); snd('web'); },
  shield(t){ for(let i=0;i<3;i++) soldier(t,15); }
};
// the heavy bolt: picks the toughest invader, then jumps, stuns and finally covers the whole field as the tower grows
function heavy(t,L,H){ const e=L.reduce((a,b)=>!a||b.hp>a.hp?b:a,null), n=lvD(t)*H.dmg; t.slam=1; const zapOne=(o,k,big)=>{ if(!alive(o)) return; if(t.lv>=2){ if(o.armor) o.armor*=.7; o.stun=Math.max(o.stun,o.boss?.25:.8); } const b=body(o), m=Math.round(n*k*(o.armor&&t.lv<2?1-o.armor:1)); strike(o.x,o.z,b.y*.6,big); o.strk=.25; o.zapT=.4; hurt(o,n*k,'bolt',t.lv>=2); if(big>1.2){ say(o.x,b.y+.75,o.z,''+m,'#a5e4ff'); if(floats.length) floats[floats.length-1].big=1.6; } };
  zapOne(e,1,1.8); ring(e.x,e.z,.9,'#9fdcff'); scorch(e.x,e.z,.8); shake=Math.max(shake,.12); snd('thunder',e.x/CX-1,.9); const more=t.lv<1?[]:t.lv>2?L.filter(o=>o!==e):foes.filter(o=>alive(o)&&o!==e&&o.immune!=='bolt'&&d2(o,e)<2).sort((a,b)=>d2(a,e)-d2(b,e)).slice(0,2);
  more.forEach((o,i)=>later.push([.07+.05*Math.min(i,8),()=>{ if(alive(o)&&alive2(o)) { if(t.lv<3) thunderbolt(body(e),body(o),1,.2); zapOne(o,t.lv>2?H.storm:H.jump,1); } }])); }
const alive2=o=>foes.includes(o);
function useAbility(t){ if(!t||t.abT>0||t.busy>0||mode!=='play'||paused) return; t.abT=TOWERS[t.k].cd; ABIL[t.k](t); snd('up'); say(t.x,1.7+t.h,t.z,TOWERS[t.k].ab[0],'#7ff0ff'); info(); }

/* ---------- towers ---------- */
function addTower(k,c,r,lv=0,path=null,spent){ path=lv?'a':null;
  const T=TOWERS[k], g=mk(k), t={k,x:c,z:r,lv,path,g,top:mkTop(k),ty:.6,over:0,pz:0,arcT:0,cdT:.4,abT:0,busy:0,anim:0,fx:[],left:0,chain:0,leap:null,raise:0,arms:[0,0],kick:[0,0],focus:0,spent:spent??T.cost,pips:[],reT:0};
  t.y0=TOPY[k];
  g.add(t.top); t.orb=mk('orb'); g.add(t.orb); g.position.set(c,0,r); scene.add(g); stat(t);
  guard(t);
  towers.push(t); return t;
}
function guard(t){ if(t.k!=='shield') return; let b=0,m=99,w=0; gates().forEach((_,v)=>{ for(let s=.8;s<LEN-.6;s+=.1){ const d=d2(at(s,0,v),t); if(d<m){ m=d; b=s; w=v; } } }); const was=t.post; t.post=b; t.pw=w; sols.forEach(s=>{ if(s.t===t) s.ps+=b-was; }); }
// free of charge; in the middle of a wave the tower needs a moment before it fights again
function relocate(t,c,r){ smoke(t.x,.1,t.z,7,.4,'#6b655c',.45,.8); t.x=c; t.z=r; stat(t); t.g.position.set(c,t.h,r); t.busy=S.run?2.5:.4; t.born=0; Object.assign(t,{disc:null,last:null,leap:null,left:0,crit:false,on:[],link:[],raise:0,arms:[0,0],over:0,focus:0}); t.fx.length=0; t.top.position.set(0,t.y0,0); guard(t); smoke(c,.1,r,7,.4,'#6b655c',.45,.8); burst(c,.3,r,'#7fe9ff',12); ring(c,r,1,'#7fe9ff'); snd('build',c/CX-1); moving=null; sel=t; ui(); save(); }
function stat(t){ const T=TOWERS[t.k]; t.hi=isRoof(t.x,t.z); t.h=t.hi?ROOF_H:0; t.R=T.range*(1+.08*t.lv)*(t.k==='hammer'&&t.lv>2?1.12:1)*boost(t.k,.03)+(t.hi?ROOF_REACH:0); t.rate=T.rate*(t.k==='hammer'&&t.lv>=2?1.3:1)*(1-.08*t.lv); t.g.scale.setScalar(size0(t)); (t.extra||[]).forEach(o=>o.parent.remove(o)); t.extra=dress(t.k,t.lv,t.path,t.g,t.top); for(const n of pens(t.k)){ const o=mk(n); t.g.add(o); t.extra.push(o); } t.pips.forEach(p=>t.g.remove(p)); t.pips=[]; for(let i=0;i<t.lv;i++){ const p=mk('pip'); p.position.set((i-(t.lv-1)/2)*.09,.075,.475); t.g.add(p); t.pips.push(p); } }
const pens=k=>(vil?.[k]||1)<3?[]:vil[k]<5?['pen3']:['pen3','pen5']; // pennants show the village level
const canBuild=(c,r)=>c>=0&&r>=0&&c<COLS&&r<ROWS&&(!BLOCK.has(c+','+r)||openRoof(c,r))&&!towers.some(t=>t.x===c&&t.z===r);
function buy(k,c,r){ const p=TOWERS[k].cost; if(!canBuild(c,r)) return say(c,.5,r,'אי אפשר לבנות כאן','#ff9aa6'); if(S.gold<p) return say(c,.5,r,'חסר זהב','#ff9aa6'); S.gold-=p; const t=addTower(k,c,r); t.busy=.45; t.born=0; smoke(c,.1,r,7,.4,'#6b655c',.45,.8); burst(c,.3,r,'#ffb060',10); snd('build',c/CX-1); pick=null; cell=null; sel=t; ui(); save(); }
function upgrade(p){ const t=sel; if(!t||t.lv>2) return; const c=upCost(t.k,t.lv); if(S.gold<c) return; S.gold-=c; t.spent+=c; t.path='a'; t.lv++; t.upAt=performance.now(); t.fresh=true; t.busy=.7; stat(t); t.pop=1; const uc='#ffc84a'; burst(t.x,.8+t.h,t.z,uc,34,3.2); ring(t.x,t.z,1.3,uc); flash(t.x,1.2+t.h,t.z,uc,14); beam(V(t.x,t.h,t.z),V(t.x,7,t.z),uc,.09,.7,.7); smoke(t.x,.1+t.h,t.z,8,.45,'#6b655c',.4,.9); snd('up'); ui(); save(); }
function sell(){ const t=sel; if(!t) return; S.gold+=Math.floor(t.spent*.7); say(t.x,.8,t.z,'+'+Math.floor(t.spent*.7),'#ffd84d'); dropTower(t); sel=null; ui(); save(); }
function dropTower(t){ drop(t); towers=towers.filter(o=>o!==t); sols.filter(s=>s.t===t).forEach(s=>s.hp=0); }

function soldier(t,life=0){ const g=mk('soldier'); scene.add(g); const hp=48*LEVEL_DMG[t.lv]; const i=sols.filter(s=>s.t===t).length; g.rotation.order='YXZ'; const s={t,g,ph:0,go:0,hp,max:hp,life,atk:0,ps:t.post+(i%2?.18:-.18)*(1+(i>>1)),lane:(i%3-1)*.24,x:t.x,z:t.z,e:null}; sols.push(s);  return s; }
const cap=t=>2+(t.lv>=2?t.lv:0);

/* ---------- roof gun ---------- */
const NEST={x:END[0]+1.08,z:END[1],y:1.62}; const gun={yaw:-R,cd:0,kick:0,n:0}, gunLv=()=>vil?.gun||1; let baseSel=false;
function gunStep(dt){ const l=gunLv(), r=GUN.range(l); gun.cd-=dt; const e=first(near(NEST,r)); if(!e) return; const a=Math.atan2(e.x-NEST.x,e.z-NEST.z), off=wrap(a-gun.yaw); gun.yaw=wrap(gun.yaw+clamp(off,-7*dt,7*dt)); if(gun.cd>0||Math.abs(off)>.25) return;
  gun.cd=GUN.rate(l); gun.kick=1; gun.n++; const side=(gun.n%2?1:-1)*(l>4&&gun.n%3===0?.17:.065)*1.4, up=l>2&&gun.n%4>1?.13:0, sn=Math.sin(gun.yaw), cs=Math.cos(gun.yaw), p=V(NEST.x+sn*.85+cs*side,NEST.y+up,NEST.z+cs*.85-sn*side), b=body(e); b.add(V(rnd(.1,-.1),rnd(.1,-.1),rnd(.1,-.1)));
  beam(p,b,'#ffc24a',.014,.07,1,1.6); part({x:p.x+sn*.08,y:p.y,z:p.z+cs*.08,t:.08,c:rgb('#ffb52e',1),star:1,s0:.42,s1:.25}); burst(b.x,b.y,b.z,'#ffe08a',2,1.4); if(gun.n%2) shards(NEST.x,NEST.y,NEST.z,['#f0b32c'],1,.45); snd('gun',e.x/CX-1); hurt(e,GUN.dmg(l),'gun'); }

/* ---------- hero ---------- */
const GATE=[END[0]-.6,END[1]+.05];
function addHero(){ const g=mk('hero'); g.rotation.order='YXZ'; scene.add(g); const hp=HERO.hp*boost('hero',.2); hero={g,x:GATE[0],z:GATE[1],px:GATE[0],pz:GATE[1],hp,max:hp,dmg:HERO.dmg*boost('hero',.18),a:-R,yaw:-R,ph:0,go:0,atk:0,lunge:0,dead:0,cd:[0,0],e:null,t:{lv:0,path:null},age:0}; }
function sendHero(x,z){ if(!hero) return; hero.px=clamp(x,-.2,COLS-.7); hero.pz=clamp(z,-.35,ROWS-.65); hero.run=true; if(hero.e?.blk===hero) hero.e.blk=null; hero.e=null; heroSel=false; ring(hero.px,hero.pz,.45,'#ffd84a'); snd('leap',hero.px/CX-1,.6); ui(); }
function heroStep(dt){ const s=hero; if(!s) return; s.cd=s.cd.map(c=>Math.max(0,c-dt));
  if(s.dead>0){ s.dead-=dt; if(s.dead<=0){ s.dead=0; s.hp=s.max; s.age=0; s.x=s.px=GATE[0]; s.z=s.pz=GATE[1]; s.g.visible=true; smoke(s.x,.3,s.z,8,.5,'#d9d5ca',.5,.8); say(s.x,1.3,s.z,'חזרתי!','#ffe27a'); snd('up'); } return; }
  for(const [a,b] of ROOFS){ const x=s.x-a,z=s.z-b,l=Math.hypot(x,z); if(l<.68){ const f=.68/(l||1); s.x=a+(x||.01)*f; s.z=b+z*f; if(Math.hypot(s.px-a,s.pz-b)<.7){ s.px=s.x; s.pz=s.z; } } }
  if(s.hp<=0){ if(s.e?.blk===s) s.e.blk=null; s.e=null; s.dead=HERO.back; s.g.visible=false; heroSel=false; blast(s.x,.5,s.z,['#1f8d86','#ee8a2a','#31456e'],1.1); say(s.x,1.2,s.z,'הגיבור נפל','#ff9aa6'); snd('hurt'); ui(); return; }
  const post={x:s.px,z:s.pz}; if(s.run&&Math.hypot(s.px-s.x,s.pz-s.z)<.12) s.run=false;
  if(s.e&&(s.e.dead||s.run||d2(s.e,post)>HERO.reach+.6)){ if(s.e.blk===s) s.e.blk=null; s.e=null; }
  if(!s.e&&!s.run) s.e=foes.filter(e=>alive(e)&&e.s>.3&&d2(e,post)<HERO.reach).sort((a,b)=>(!!a.blk-!!b.blk)||d2(a,s)-d2(b,s))[0]||null;
  let gx=s.px,gz=s.pz; if(s.e){ const w=.36+.12*s.e.size, l=d2(s.e,s)||1; gx=s.e.x+(s.x-s.e.x)/l*w; gz=s.e.z+(s.z-s.e.z)/l*w; }
  const dx=gx-s.x,dz=gz-s.z,l=Math.hypot(dx,dz),v=Math.min(l,HERO.spd*dt); s.mv=v>.003; s.ph+=v*6.4; if(l>.01){ s.x+=dx/l*v; s.z+=dz/l*v; }
  if(s.mv) for(const t of towers){ const q=d2(t,s); if(q<.55){ const nx=(s.x-t.x)/(q||1),nz=(s.z-t.z)/(q||1), side=nx*dz-nz*dx>0?1:-1; s.x=t.x+nx*.56-nz*side*v; s.z=t.z+nz*.56+nx*side*v; } } // slide round towers
  if(s.run&&towers.some(t=>Math.hypot(t.x-s.px,t.z-s.pz)<.56)&&l<.62) { s.px=s.x; s.pz=s.z; s.run=false; }
  if(s.e&&d2(s.e,s)<.62+.14*s.e.size){ if(!s.e.fly&&!s.e.blk) s.e.blk=s; s.a=Math.atan2(s.e.x-s.x,s.e.z-s.z); s.atk-=dt; if(s.atk<=0){ s.atk=.85; s.lunge=1; const e=s.e; later.push([.2,()=>{ if(!alive(e)||s.dead) return; hurt(e,s.dmg,'hero'); foes.forEach(o=>{ if(o!==e&&alive(o)&&!o.fly&&d2(o,e)<.7) hurt(o,s.dmg*.5,'hero'); }); const b=body(e); burst(b.x,b.y,b.z,'#ffd24a',5,2); snd('hit',e.x/CX-1,.9); }]); } }
  else { if(l>.05) s.a=Math.atan2(dx,dz); if(!s.e) s.hp=Math.min(s.max,s.hp+s.max*.035*dt); } }
function heroAct(i){ const s=hero; if(!s||s.dead||s.cd[i]>0||mode!=='play'||paused) return; s.cd[i]=HERO.ab[i][1]; say(s.x,1.5,s.z,HERO.ab[i][0],'#ffe27a');
  if(i===0){ s.slam=.001; later.push([.32,()=>{ if(s.dead) return; shake=.35; snd('thunder',s.x/CX-1,.6); ring(s.x,s.z,1.6,'#ffe0a0'); scorch(s.x,s.z,1.6); shards(s.x,.1,s.z,['#5d636f','#c3c6c2','#79b046'],14,1.2); smoke(s.x,.05,s.z,10,.3,'#d9d5ca',.6,2.2); foes.forEach(e=>{ if(alive(e)&&!e.fly&&d2(e,s)<1.6+.1*e.size){ e.stun=Math.max(e.stun,e.boss?.4:1.1); hurt(e,s.dmg*3,'hero'); } }); }]); }
  else { rally=time+6; s.cheer=1; snd('wave'); ring(s.x,s.z,3,'#ffd84a'); towers.forEach(t=>{ t.sv=(t.sv||0)-4; burst(t.x,1,t.z,'#ffd84a',7,1.8); ring(t.x,t.z,.8,'#ffd84a'); }); } }
function drawHero(d,T){ const s=hero; if(!s||s.dead) return; s.age+=d; s.lunge=Math.max(0,s.lunge-d*2.3); s.slam=s.slam>0&&s.slam<1.05?s.slam+d:0; s.cheer=Math.max(0,(s.cheer||0)-d*.9); s.go+=((s.mv?1:0)-s.go)*Math.min(1,d*10); s.yaw+=wrap(s.a-s.yaw)*Math.min(1,d*11);
  const born=s.age<.35?1-Math.pow(1-s.age/.35,3):1, w=.98*born; const deep=wet(s.x,s.z); s.wade=(s.wade||0)+((deep?.34:0)-(s.wade||0))*Math.min(1,d*9); if(deep&&s.mv&&Math.random()<d*14) smoke(s.x,-.05,s.z,1,.2,'#c8ced2',.4,.5); s.g.position.set(s.x,-s.wade,s.z); s.g.rotation.set(0,s.yaw,0); s.g.scale.setScalar(w);
  poseAlly(s.g,s.ph,s.go,{hero:1,stride:6.2832/6.4/.98,hit:s.lunge>0?1-s.lunge:0,slam:s.slam,cheer:s.cheer,flin:flinch(s,d),t:T});
  if(heroSel||s.run){ heroM.visible=true; heroM.position.set(heroSel?s.x:s.px,.055,heroSel?s.z:s.pz); heroM.scale.setScalar(.42+.03*Math.sin(T*6)); } }

/* ---------- simulation step ---------- */
function step(dt){
  time+=dt;
  if(S.run&&queue.length){ S.spawnT-=dt; if(S.spawnT<=0){ const [k,g]=queue.shift(); spawn(k,0,!ARENA.way2?0:FOES[k].boss?S.wave/5&1:gateN++&1); S.spawnT=g; } }
  later=later.filter(l=>{ l[0]-=dt; if(l[0]<=0){ l[1](); return false; } return true; });
  for(const e of foes){
    if(e.dead){ e.dead-=dt; if(e.dead<=0){ e.gone=true; drop(e); } continue; }
    e.hitT-=dt; if(e.zapT>0) e.zapT-=dt; if(e.slowT>0) e.slowT-=dt; else e.slow=0;
    if(e.blk&&(e.blk.hp<=0||e.blk.e!==e)) e.blk=null;
    if(e.boss&&bossStep(e,dt)) continue;
    if(e.stun>0){ e.stun-=dt; continue; }
    if(e.blk){ e.atk-=dt; if(e.atk<=0){ e.atk=.9; snd('hit',e.x/CX-1,.7); e.blk.hp-=e.hit*(1+.07*(S.wave-1))*[1,.6,.45,.3][e.blk.t.lv]; burst(e.blk.x,.5,e.blk.z,'#ffc070',4,1.4); } }
    else e.s+=e.spd*(1-e.slow)*(e.dash>0?POWER.rush*(1-e.slow):1)*dt;
    place(e);
    if(e.s>=LEN-.08){ S.lives=Math.max(0,S.lives-e.cost); shake=.4; snd('hurt'); say(e.x,1.2,e.z,'-'+e.cost,'#ff5a6e'); keep.sv=(keep.sv||0)+6; burst(END[0]+.5,.7,END[1],'#ffd24a',14,3); shards(END[0]+.5,.7,END[1],['#c6c8c1','#9ba1a4'],9,1.1); smoke(END[0]+.5,.4,END[1],5,.5,'#d9d5ca',.5,.8); kill(e,false); hud(); if(S.lives<=0) return end(false); }
  }
  foes=foes.filter(e=>!e.gone);
  for(const t of towers){
    if(t.busy>0){ t.busy-=dt; continue; } if(t.numb>0){ t.numb-=dt; if(!t.leap) continue; } if(t.abT>0){ t.abT-=dt; }
    if(t.k==='hammer'){ // the field never switches off while anything stands inside it
      if(t.over>0) t.over-=dt; const L=near(t,t.R).filter(e=>e.immune!=='bolt'||(hurt(e,0,'bolt'),false)); t.on=L; t.link=[]; t.cdT-=dt; t.pz-=dt; if(!L.length){ t.pz=Math.min(t.pz,.1); continue; }
      const pulse=t.pz<=0; if(pulse){ t.pz=1.5; t.slam=1; snd('thunder',t.x/CX-1,.55); if(t.lv>=2) L.forEach(e=>e.stun=Math.max(e.stun,(e.boss?.15:.4)+.15*t.lv)); }
      const chain=[]; { let from=L[L.length-1]; const hit=new Set(L); for(let i=0;i<1+t.lv*2;i++){ const e=foes.filter(x=>alive(x)&&x.immune!=='bolt'&&!hit.has(x)&&d2(x,from)<1.9).sort((a,b)=>d2(a,from)-d2(b,from))[0]; if(!e) break; chain.push([from,e]); hit.add(e); from=e; } }
      t.link=chain; { const H=TOWERS.hammer.heavy; t.hv=(t.hv??1)-dt; if(t.hv<=0){ t.hv=H.every[t.lv]*(t.hi?.7:1); heavy(t,L,H); } } if(t.cdT<=0){ t.cdT=.15; const n=lvD(t)*.15/t.rate*(t.over>0?2:1); L.forEach(e=>{ e.zapT=.3; hurt(e,n,'bolt'); }); chain.forEach(([,e])=>{ e.zapT=.3; hurt(e,n*.8,'bolt'); }); } continue; }
    if(t.k==='shield'){ shieldThrow(t,dt); const n=sols.filter(s=>s.t===t&&!s.life).length; if(n<cap(t)){ t.reT-=dt; if(t.reT<=0){ if(!t.free||t.free<2){ t.free=(t.free||0)+1; soldier(t); } else if(S.gold>=3&&S.run){ S.gold-=3; hud(); soldier(t); } t.reT=t.free<2?.3:t.rate*(t.path==='b'?.55:1); } } else t.reT=t.rate*(t.path==='b'?.55:1); continue; }
    if(t.k==='laser'){ t.hold=Math.max(0,(t.hold||0)-dt); const up=t.focus>0||t.hold>0||(t.cdT<.34&&near(t,t.R).length>0); if(up&&t.hold<=0&&t.focus<=0) botAim(t); t.raise=clamp((t.raise||0)+(up?dt/.26:-dt/.4),0,1); }
    if(t.focus>0){ t.focus-=dt; t.tick-=dt; const e=first(near(t,t.R*1.15)); if(e){ t.ty=wrap(Math.atan2(e.x-t.x,e.z-t.z)+(Math.abs(wrap(Math.atan2(e.x-t.x,e.z-t.z)+.7-camYaw()))<Math.abs(wrap(Math.atan2(e.x-t.x,e.z-t.z)-.7-camYaw()))?.7:-.7)); if(t.lv<1) t.ty=wrap(Math.atan2(e.x-t.x,e.z-t.z)-.7); t.tgs=[e,e]; t.arms=[t.lv<1?0:1,1]; if(t.tick<=0){ t.tick=.1; zap(t,e,lvD(t)*.22,true,t.lv<1?1:2); t.kick=[.5,.5]; snd('laser',t.x/CX-1); } } continue; }
    if(t.leap){ const L=t.leap; L.p+=dt/(L.back?.36:TOWERS.hunter.leap.fly); if(L.p>=1){ if(L.back) t.leap=null; else { land(t,L.at); nextLeap(t); } } continue; }
    if(t.load>0){ t.load-=dt; if(t.load<=0){ t.load=0; t.leap={p:0,at:t.spot}; snd('leap',t.x/CX-1); } continue; }
    t.cdT-=dt; if(t.cdT<=0) t.cdT=FIRE[t.k](t)?t.rate:.08;
  }
  for(const s of shots){ s.p+=dt/.22; if(!s.e.dead) s.b=body(s.e); if(!s.b){ s.done=true; continue; } if(s.p>=1){ s.done=true; const e=s.e,t=s.t; if(!e.dead){ const base=.4+.05*t.lv, was=e.slowT>0?e.slow:0; slow(e,Math.min(.8,Math.max(base,was+.1*t.lv)),2.2); hurt(e,lvD(t)); if(t.hi) foes.forEach(o=>{ if(o!==e&&alive(o)&&d2(o,e)<1.1) slow(o,base,2.2); }); if(t.lv>=2&&e.immune!=='web'&&!(time-(e.pl||-9)<2.5)){ e.pl=time; e.s=Math.max(.3,e.s-(.35+.3*t.lv)*(e.boss?.4:1)); e.blk=null; } } smoke(s.b.x,s.b.y,s.b.z,4,.2,'#c8ced2',.5,.6); silks.push({t,e,q:0,to:[0,1,2,3].map(i=>({sd:i%2?1:-1,v:V(rnd(.2,-.2),rnd(.25,-.25),rnd(.2,-.2))}))}); } }
  shots=shots.filter(s=>!s.done||(drop(s),false));
  for(const s of sols){
    if(s.life){ s.life-=dt; if(s.life<=0) s.hp=0; }
    if(s.hp<=0){ s.gone=true; drop(s); smoke(s.x,.4,s.z,5,.35,'#33363f',.6,.5); if(s.e?.blk===s) s.e.blk=null; continue; }
    if(s.e&&(s.e.dead||!sameWay(s.e.s,s.e.w,s.t.post,s.t.pw)||s.e.blk&&s.e.blk!==s||Math.abs(s.e.s-s.t.post)>1.7)){ if(s.e.blk===s) s.e.blk=null; s.e=null; }
    if(!s.e) s.e=foes.filter(e=>alive(e)&&!e.fly&&!e.blk&&!sols.some(o=>o!==s&&o.e===e)&&sameWay(e.s,e.w,s.t.post,s.t.pw)&&Math.abs(e.s-s.t.post)<1.2).sort((a,b)=>b.s-a.s)[0]||null;
    let g=at(s.ps,s.lane,s.t.pw); if(s.e) g=at(s.e.s+.32*s.e.size,s.e.lane,s.e.w); const d=Math.hypot(g.x-s.x,g.z-s.z), m=Math.min(d,1.9*dt); s.mv=m>.002&&d>.01; if(s.mv) s.ph+=m*7.2; if(d>.01){ s.x+=(g.x-s.x)/d*m; s.z+=(g.z-s.z)/d*m; }
    if(s.e&&d<.3){ s.e.blk=s; s.a=Math.atan2(s.e.x-s.x,s.e.z-s.z); s.atk-=dt; if(s.atk<=0){ s.atk=.8; s.lunge=1; hurt(s.e,lvD(s.t)); } } else { s.a=d>.05?Math.atan2(g.x-s.x,g.z-s.z):at(s.ps,0,s.t.pw).a+Math.PI; if(!s.e) s.hp=Math.min(s.max,s.hp+4*dt); }
  }
  sols=sols.filter(s=>!s.gone);
  heroStep(dt); gunStep(dt); rocketStep(dt);
  if(S.run&&!queue.length&&!foes.length) cleared();
}
// the big shield flies out, bounces from enemy to enemy and returns to the tower
const roadBody=e=>V(e.x,LOOK[e.k].h*LOOK[e.k].k+(e.fly?.42:0)-.08,e.z); // the real place on the road; the drawn spacing must not change flight times
function shieldThrow(t,dt){ const D=t.disc, home=peak(t,TOPY.shield); t.cdT-=dt; if(!D){ if(t.cdT>0) return; const e=first(near(t,t.R)); if(!e){ t.cdT=.1; return; } t.cdT=3.2; t.disc={p:0,from:home,to:roadBody(e),e,hit:new Set(),left:3+t.lv}; snd('leap',t.x/CX-1,1.3); return; }
  if(D.e&&!D.e.dead) D.to=roadBody(D.e); D.p+=dt*4.4/Math.max(.5,D.from.distanceTo(D.to)); if(D.p<1) return; if(!D.e){ t.disc=null; snd('build',t.x/CX-1,.35); return; }
  if(!D.e.dead){ hurt(D.e,lvD(t)*1.7,'disc'); burst(D.to.x,D.to.y,D.to.z,'#cfe4ff',10,2.4); flash(D.to.x,D.to.y+.2,D.to.z,'#9fc4ff',3); snd('build',D.to.x/CX-1,.6); } D.hit.add(D.e); D.left--; const next=D.left>0?foes.filter(e=>alive(e)&&e.s>.3&&!D.hit.has(e)&&Math.hypot(e.x-D.to.x,e.z-D.to.z)<1.9).sort((a,b)=>Math.hypot(a.x-D.to.x,a.z-D.to.z)-Math.hypot(b.x-D.to.x,b.z-D.to.z))[0]:null;
  D.from=D.to.clone(); D.p=0; D.e=next||null; D.to=next?roadBody(next):home; }
// the panther throws itself at the thickest group: it picks where they will be when it comes down, and everyone around that spot is hit
const landR=t=>TOWERS.hunter.leap.area[t.lv], landHit=(t,e,x,z)=>{ const q=Math.hypot(e.x-x,e.z-z)-.12*e.size, r=landR(t); return q>r?0:1-.5*clamp(q/r,0,1); };
function spotFor(t,T){ const n=lvD(t), l=near(t,t.R), all=foes.filter(e=>alive(e)&&(t.hi||!e.fly)).map(e=>{ const go=e.blk?0:Math.max(0,T-Math.max(0,e.stun))*e.spd*(1-e.slow), p=at(e.s+go,e.lane,e.w); return {e,x:p.x,z:p.z,hp:e.hp,size:e.size,a:e.armor||0}; }); let best=null,m=0; for(const c of all) if(l.includes(c.e)){ let v=.01*c.e.s; for(const o of all) if(o.e.immune!=='bite') v+=Math.min(o.hp,n*(1-o.a)*landHit(t,o,c.x,c.z)); if(v>m){ m=v; best=c; } } return best&&V(best.x,.03,best.z); }
function readyLeap(t){ const L=TOWERS.hunter.leap; t.load=t.wild?.2:L.load; t.spot=spotFor(t,t.load+L.fly); t.left--; }
function nextLeap(t){ const L=TOWERS.hunter.leap, w=t.wild?.16:.34, p=t.left>0?spotFor(t,w+L.fly):null; if(p){ t.left--; t.spot=p; t.leap={p:-w/L.fly,at:p}; } else { t.left=0; t.wild=false; t.spot=null; t.leap={p:0,back:true}; } }
function land(t,p){ const n=lvD(t), r=landR(t), x=p.x/CX-1; for(const e of [...foes]) if(alive(e)&&(t.hi||!e.fly)){ const k=landHit(t,e,p.x,p.z); if(!k) continue; { const X=e.x+(e.ox||0)-p.x, Z=e.z+(e.oz||0)-p.z, q=Math.hypot(X,Z)||1; e.fling={q:0,x:X/q*k,z:Z/q*k,k:k*(e.boss?.15:e.armor?.6:1)}; } if(t.lv>1) e.stun=Math.max(e.stun,e.boss?.25:TOWERS.hunter.leap.stun); hurt(e,n*k,'bite'); }
  shake=Math.max(shake,.22+.05*t.lv); lens(-.035,.12); snd('bite',x); snd('thunder',x,.4); ring(p.x,p.z,r,'#ffb46a'); ring(p.x,p.z,r*.6,'#ffe2b8'); crack(p.x,p.z,r); shards(p.x,.08,p.z,['#5d636f','#8b9099','#b9bcbb'],9+t.lv*2,1); flash(p.x,.7,p.z,'#ffb46a',9);
  for(let i=0;i<22;i++){ const a=i*.2856+rnd(.2), q=r*.35, v=r*rnd(3.4,2.3); part({x:p.x+Math.cos(a)*q,y:.12,z:p.z+Math.sin(a)*q,vx:Math.cos(a)*v,vy:rnd(.55,.1),vz:Math.sin(a)*v,drag:.9,t:rnd(.95,.55),c:rgb(i%3?'#b3aa9d':'#8f877d',1),add:0,a:.6,s0:.26,s1:.62}); } }
// flat pictures on the road: the circle that shows where it will land, and the cracks it leaves
const zones=[], cracks=[], flat=(geo,c,o)=>{ const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})); m.rotation.x=-R; m.renderOrder=2; return m; };
function crackGeo(){ const P=[], tri=(a,b,c)=>P.push(...a,0,...b,0,...c,0); let sd=7; const r=()=>(sd=(sd*16807)%2147483647)/2147483647; for(let i=0;i<9;i++){ let a=i*.698+r()*.4, x=0,y=0,w=.085; const n=3+(r()*2|0); for(let k=0;k<n;k++){ const b=a+(r()-.5)*1.1,l=(.55+r()*.45)/n*1.15,X=x+Math.cos(b)*l,Y=y+Math.sin(b)*l,v=k===n-1?.002:w*.62, nx=-Math.sin(b),ny=Math.cos(b); tri([x-nx*w,y-ny*w],[X-nx*v,Y-ny*v],[X+nx*v,Y+ny*v]); tri([x-nx*w,y-ny*w],[X+nx*v,Y+ny*v],[x+nx*w,y+ny*w]); x=X;y=Y;w=v; } } const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); return g; }
function crack(x,z,r){ let m=cracks.find(m=>!m.visible)||(cracks.length>11?cracks.reduce((a,b)=>a.t<b.t?a:b):null); if(!m){ m=flat(cracks.g||(cracks.g=crackGeo()),'#1d1a22',.8); scene.add(m); cracks.push(m); } m.visible=true; m.t=3.2; m.position.set(x,.043,z); m.scale.setScalar(r*1.12); m.rotation.z=x*7+z*3; }
function drawZones(d){ let i=0; for(const t of towers) if(t.k==='hunter'&&t.spot&&(t.load>0||t.leap&&!t.leap.back)){ let z=zones[i++]; if(!z){ z=new THREE.Group(); z.add(flat(new THREE.CircleGeometry(1,40),'#ff8a3a',.2),flat(new THREE.RingGeometry(.94,1,48),'#ffc27a',.95),flat(new THREE.CircleGeometry(1,40),'#ffb066',.3)); scene.add(z); zones.push(z); } const L=TOWERS.hunter.leap, w=t.leap?.p<0?-t.leap.p*L.fly:t.leap?0:t.load, left=w+(t.leap?(1-Math.max(0,t.leap.p)):1)*L.fly; z.visible=true; z.position.set(t.spot.x,.05,t.spot.z); z.scale.setScalar(landR(t)); z.children[2].scale.setScalar(clamp(1-left/(L.load+L.fly),.02,1)); } for(;i<zones.length;i++) zones[i].visible=false;
  for(const m of cracks) if(m.visible){ m.t-=d; if(m.t<=0) m.visible=false; else { m.material.opacity=Math.min(.85,m.t*.5); const h=clamp((m.t-2.5)/.7,0,1); m.material.color.setRGB(.11+.89*h,.10+.42*h,.13+.02*h); } } }

/* ---------- waves ---------- */
let gateN=0; // invaders come out of the two gates in turn
function startWave(){ if(S.run||mode!=='play') return; S.run=true; gateN=0; if(ARENA.way2&&S.wave===1) banner('שני שערים','הפולשים באים משני הצדדים'); queue=[]; waveTot=0; S.spawnT=.2; waveOf(S.wave).forEach(([k,n])=>{ const gap={blob:.85,run:.5,tank:1.35,fly:.8,}[k]||2; for(let i=0;i<n;i++) queue.push([k,i===n-1?1.6:gap]); }); snd('wave'); ui(); }
function cleared(){ S.run=false; const bonus=25+S.wave*4+Math.min(30,Math.floor(S.gold*.08)); S.gold+=bonus; const gems=3+Math.min(12,S.wave)+(S.wave===WAVES_TO_WIN&&!S.endless?40:0); vil.gem+=gems; S.gems=(S.gems||0)+gems; saveVil(); if(S.wave===WAVES_TO_WIN&&!S.endless){ S.wave++; S.endless=true; save(); return end(true); } S.wave++; snd('win'); banner('הגל נהדף',`בונוס: ${bonus} זהב ו־${gems} יהלומים`); ui(); save(); }
function end(win,quit){
  mode='over'; moving=pick=null; noteBest(win?S.wave-1:S.wave); $('sH').hidden=false; if(!win) save(null); const n=life()>=.9?3:life()>=.5?2:1; if(win) noteStars(n); snd(win?'win':'hurt'); $('scr').hidden=false; $('stars').hidden=!win;
  $('stars').innerHTML=[1,2,3].map(i=>`<svg viewBox="0 0 24 24"><path fill="${i<=n?'#ffc928':'#6f7f97'}" stroke="#18202e" stroke-width="1.6" stroke-linejoin="round" d="m12 2 3 6.700 7.200.7-5.400 4.900 1.600 7.200L12 17.700 5.600 21.500l1.600-7.200L1.800 9.400 9 8.700Z"/></svg>`).join('');
  $('lg').hidden=true; $('sT').hidden=false; $('sT').textContent=quit?'הקרב נעצר':win?'הבסיס ניצל':'הבונקר נפל'; const can=affordable();
  $('sP').textContent=win?`נשארו לכם ${S.lives} מתוך ${S.max} חיים. אפשר להמשיך לגלים קשים יותר.`:can?'יש לכם מספיק יהלומים כדי לחזק את הבסיס לפני הקרב הבא.':'כל גל שנהדף מוסיף יהלומים לשדרוג הבסיס.';
  $('tiles').hidden=false; $('tiles').innerHTML=[[WAVEI,win?S.wave-1:S.wave,win?'גלים נהדפו':'הגל שהגעתם אליו'],[GEM,S.gems||0,'יהלומים'],[`<img src="${icons.blob||''}" alt="">`,S.kills||0,'פולשים חוסלו']].map(([ic,n,t])=>`<div>${ic}<b>${n}</b><span>${t}</span></div>`).join(''); baseBadge(); sel=null; paused=false;
  $('sC').hidden=false; $('sA').textContent=win?'להמשיך בלי סוף':'לנסות שוב'; $('sA').onclick=win?()=>{ mode='play'; $('scr').hidden=true; ui(); }:()=>restart(); const nx=win&&ARENAS[AI+1]&&unlocked(AI+1)?AI+1:0; $('sB').hidden=!win; $('sB').textContent=nx?'למפה הבאה: '+ARENAS[nx].name:'משחק חדש'; $('sB').onclick=nx?()=>{ goArena(nx); }:()=>restart(); ui();
}
function wipe(){ [...foes,...towers,...sols,...shots,...rockets].forEach(drop); rockets=[]; bits.length=soot.length=0; if(hero){ drop(hero); hero=null; } heroSel=baseSel=false; roofSel=null; rally=-9; gun.yaw=-R; gun.cd=0; foes=[];towers=[];sols=[];shots=[];later=[];queue=[];floats=[]; pick=sel=cell=moving=null; }
function restart(d){ leaveHome(); wipe(); S=fresh(); if(d){ Object.assign(S,{wave:d.wave,gold:d.gold,lives:d.lives,max:Math.max(d.lives,d.max||START_LIVES),gems:d.gems||0,kills:d.kills||0,endless:!!d.endless}); if(Array.isArray(d.roofs)&&d.roofs.every(q=>isRoof(q.c,q.r))) S.roofs=d.roofs.map(q=>({c:q.c,r:q.r,open:!!q.open})); d.t.forEach(a=>addTower(...a)); } addHero(); syncRoofs(); mode='play'; paused=false; $('scr').hidden=true; ui(); save(); }
const slot=(i=AI)=>'island-td'+ARENAS[i].key;
// The checkpoint is taken between waves, and restores exactly that moment.
function save(v){ if(v===null) saved=null; else { if(S.run) return; noteBest(S.wave); saved={a:AI,m:MAP,wave:S.wave,gold:S.gold,lives:S.lives,max:S.max,gems:S.gems||0,kills:S.kills||0,endless:S.endless,roofs:S.roofs,t:towers.map(t=>[t.k,t.x,t.z,t.lv,t.path,t.spent])}; } try{ saved?localStorage.setItem(slot(),JSON.stringify(saved)):localStorage.removeItem(slot()); }catch(e){} }
const moved=d=>d&&Array.isArray(d.t)&&d.m!==MAP?{...d,m:MAP,gold:d.gold+d.t.reduce((n,a)=>n+(+a[5]||0),0),t:[]}:d; // new layout: full refund, same wave
const okSave=v=>{ if(v&&(v.a||0)!==AI) return null; const d=moved(v); return d&&d.wave>=1&&d.lives>0&&Array.isArray(d.t)&&d.t.every(a=>TOWERS[a[0]]&&(!BLOCK.has(a[1]+','+a[2])||(d.roofs||[]).some(q=>q.open&&q.c===a[1]&&q.r===a[2])))?d:null; };

/* ---------- interface ---------- */
// the entrance: a strip with the face and name of the boss
let cardT; function bossCard(e){ hud(); const b=$('bcard'); b.innerHTML=`<img src="${icons[e.k]||''}" alt=""><div><small>${e.early?'בוס המפה':'הקרב האחרון'}</small><b>${e.name}</b><span>${e.note}</span></div>`; b.classList.add('on'); clearTimeout(cardT); cardT=setTimeout(()=>b.classList.remove('on'),3000); }
let banT; function banner(a,b=''){ hud(); $('ban').innerHTML=`${a}<small>${b}</small>`; $('ban').classList.add('on'); clearTimeout(banT); banT=setTimeout(()=>$('ban').classList.remove('on'),2600); }
const WAVEI='<svg viewBox="0 0 24 24"><path fill="#ee8a2a" stroke="#18202e" stroke-width="1.500" stroke-linejoin="round" d="M5 22V3h14l-4 5 4 5H8v9z"/></svg>', WING=(k,hi)=>`<span class="air${TOWERS[k].air||hi?'':' no'}"><svg viewBox="0 0 24 24"><path fill="#fff" d="M2 7c4 0 7 1.500 10 5 3-3.500 6-5 10-5-1 5-4.500 9-10 11C6.500 16 3 12 2 7Z"/>${TOWERS[k].air||hi?'':'<path stroke="#18202e" stroke-width="5" d="M4 21 20 3"/><path stroke="#ff7a6a" stroke-width="2.800" d="M4 21 20 3"/>'}</svg></span>`, reach=k=>TOWERS[k].air?'תוקף קרקע ואוויר':'תוקף קרקע בלבד';
const bump=(el,c)=>{ el.classList.remove('bump','hit'); void el.offsetWidth; el.classList.add(c); };
let last={}; function hud(){ document.body.classList.toggle('boss',mode==='play'&&foes.some(e=>e.boss&&alive(e))); if(mode==='play'){ if(S.gold>last.g) bump($('hG').parentNode,'bump'); if(S.lives<last.l) bump($('hL').parentNode,'hit'); } last={g:S.gold,l:S.lives}; $('hL').textContent=S.lives; $('hG').textContent=S.gold; $('hW').textContent='גל '+S.wave+(S.endless?'':'/'+WAVES_TO_WIN); document.querySelectorAll('.card').forEach(b=>b.classList.toggle('no',S.gold<TOWERS[b.dataset.k].cost)); document.querySelectorAll('.st[data-c],#rfB').forEach(b=>b.disabled=S.gold<+b.dataset.c); }
// how much of the wave is left; while a commander is on the field the bar shows its life instead
let waveTot=0, progKey=''; function progHud(){ const on=mode==='play'&&S.run; let left=0,boss=null; if(on){ left=queue.length; for(const e of foes) if(alive(e)){ left++; if(e.boss&&(!boss||e.hp>boss.hp)) boss=e; } waveTot=Math.max(waveTot,left); }
  const f=boss?boss.hp/boss.max:left/(waveTot||1), key=on+'|'+left+'|'+(boss?boss.k+Math.ceil(f*100):''); if(key===progKey) return; progKey=key; const p=$('prog'); p.hidden=!on; if(!on) return; p.classList.toggle('boss',!!boss); p.firstElementChild.style.width=clamp(boss?f:1-f,0,1)*100+'%'; p.lastElementChild.textContent=boss?boss.name:left===1?'נשאר פולש אחד':`נשארו ${left} פולשים`; p.setAttribute('aria-valuenow',Math.round((boss?f:1-f)*100)); }
/* ---------- home screen: a living corner of the city, one big battle button, tabs underneath ---------- */
const INTRO=$('sP').textContent, atHome=()=>mode==='menu'&&document.body.classList.contains('home');
const bestWave=(i=AI)=>{ try{ return +localStorage.getItem('island-td-best'+ARENAS[i].key)||0; }catch(e){ return 0; } }, noteBest=w=>{ if(w>bestWave()) try{ localStorage.setItem('island-td-best'+ARENA.key,w); }catch(e){} };
// stars are kept per arena; a city beaten before stars were kept counts as one
const starsOf=i=>{ if(ARENAS[i].soon) return 0; let n=0; try{ n=+localStorage.getItem('island-td-stars'+ARENAS[i].key)||0; }catch(e){} return n||(bestWave(i)>WAVES_TO_WIN?1:0); }, noteStars=n=>{ if(n>starsOf(AI)||bestWave()>WAVES_TO_WIN) try{ localStorage.setItem('island-td-stars'+ARENA.key,Math.max(n,starsOf(AI))); }catch(e){} }, unlocked=i=>!ARENAS[i].soon&&(i===0||starsOf(i-1)>0);
const seen=()=>{ try{ return !!localStorage.getItem('island-td-seen'); }catch(e){ return false; } };
const SHOW=[['laser',9,5,3],['hammer',9,7,2],['hunter',9,3,2],['web',10,6,1],['shield',10,4,2]], SPOT={x:10,z:5};
function showcase(){ wipe(); SHOW.forEach(([k,c,r,lv])=>{ const t=addTower(k,c+ARENA.show[0],r+ARENA.show[1],lv,null,0); t.abT=1; t.ty=R; t.top.rotation.y=R; }); addHero(); hero.x=hero.px=11.1+ARENA.show[0]; hero.z=hero.pz=5+ARENA.show[1]; SPOT.x=10+ARENA.show[0]; SPOT.z=5+ARENA.show[1]; hero.a=hero.yaw=R; S.roofs=ARENA.shown.map(([c,r])=>({c,r,open:false})); syncRoofs(); }
function homeHud(){  $('hGm').textContent=vil?.gem||0; const b=bestWave(); $('hBest').hidden=!b; $('hBest').textContent='שיא: גל '+b; $('hSnd').innerHTML=`<svg viewBox="0 0 24 24"><path fill="#fff" d="M3 9h4l6-5v16l-6-5H3z"/><path fill="none" stroke="${mute?'#ff5a6e':'#fff'}" stroke-width="2.600" stroke-linecap="round" d="${mute?'m16 9 5 6m0-6-5 6':'M16.500 8.500a5 5 0 0 1 0 7'}"/></svg>`; const n=affordable(); $('nBase').querySelector('.num')?.remove(); if(n) $('nBase').insertAdjacentHTML('beforeend',`<i class="num" aria-label="${n} שדרוגים זמינים">${n}</i>`); }
function goHome(){ showcase(); S=Object.assign(S,{wave:1}); mode='menu'; paused=false; const d=saved, on=d&&(d.t.length||d.wave>1), w=on?d.wave:1; document.body.classList.add('home'); $('scr').hidden=false; $('lg').hidden=false; $('sT').hidden=$('stars').hidden=$('tiles').hidden=$('sH').hidden=true; $('sP').textContent=INTRO; $('sP').hidden=seen();
  $('sA').disabled=false; $('sA').textContent=on?'להמשיך מגל '+w:'לקרב!'; $('sA').onclick=()=>restart(on?d:undefined); const nb=$('sB'); nb.hidden=!on; nb.textContent='משחק חדש'; nb.onclick=()=>{ if(nb.dataset.sure){ delete nb.dataset.sure; return restart(); } nb.dataset.sure=1; nb.textContent='למחוק את הקרב השמור? לחצו שוב'; setTimeout(()=>{ if(nb.dataset.sure){ delete nb.dataset.sure; nb.textContent='משחק חדש'; } },3500); };
  $('hProg').querySelector('u').style.width=clamp((w-1)/WAVES_TO_WIN,0,1)*100+'%'; $('hProg').querySelector('span').textContent=ARENA.name+' · '+(w>WAVES_TO_WIN?'מצב בלי סוף':`גל ${w} מתוך ${WAVES_TO_WIN}`); homeHud(); ui(); }
function leaveHome(){ if(!document.body.classList.contains('home')) return; document.body.classList.remove('home'); try{ localStorage.setItem('island-td-seen',1); }catch(e){} fitted=''; Object.assign(U,HOME); Object.assign(aimV,HOME); $('sP').hidden=false; delete $('sB').dataset.sure; }
// a slow sway round the squad, sized to the part of the screen the menu leaves free
function homeCam(T){ const lg=$('logo').getBoundingClientRect(), low=$('sP').hidden||H<=480?$('sA'):$('sP'), short=H<=480&&W>H, free=short?[$('sA').getBoundingClientRect().right+4,8,W-4,H-8]:[0,lg.bottom,W,low.getBoundingClientRect().top-4], fw=Math.max(120,free[2]-free[0]), fh=Math.max(120,free[3]-free[1]);
  const yaw=R+(calm?0:Math.sin(T*.16)*.3), el=.5; let dist=12, b; cam.clearViewOffset(); cam.aspect=W/H; cam.updateProjectionMatrix();
  const aim=()=>{ cam.position.set(SPOT.x+Math.sin(yaw)*Math.cos(el)*dist,Math.sin(el)*dist,SPOT.z+Math.cos(yaw)*Math.cos(el)*dist); cam.lookAt(SPOT.x,.5,SPOT.z); cam.updateMatrixWorld(); };
  for(let i=0;i<5;i++){ aim(); b=[1e9,1e9,-1e9,-1e9]; for(const [x,z] of [[8.9,2.35],[8.9,7.65],[11.3,3.3],[11.3,6.7],[9,5]]) for(const y of [0,z===5?2.7:2.05]){ const p=V(x+ARENA.show[0],y,z+ARENA.show[1]).project(cam), X=(p.x+1)/2*W, Y=(1-p.y)/2*H; b=[Math.min(b[0],X),Math.min(b[1],Y),Math.max(b[2],X),Math.max(b[3],Y)]; } dist*=Math.max((b[2]-b[0])/(fw*.98),(b[3]-b[1])/fh); }
  aim(); cam.setViewOffset(W,H,(b[0]+b[2])/2-(free[0]+fw/2),(b[1]+b[3])/2-(free[1]+fh/2),W,H); cam.updateMatrixWorld(); upp=2*dist*Math.tan(cam.fov*Math.PI/360)/H; INK.px.value=1.1*upp/dist; scene.fog.near=dist*1.6; scene.fog.far=dist*4.2; }
function sheet(id){ for(const s of ['lib','how','maps']) $(s).hidden=s!==id; if(id) $(id).querySelector('[data-x]').focus({preventScroll:true}); }
function listLib(){ $('lL').innerHTML=KEYS.map(k=>{ const T=TOWERS[k]; return `<li><img src="${icons[k]}" alt=""><div><h3>${T.name}<small>${T.air?'קרקע ואוויר':'קרקע בלבד'}</small></h3><p>${T.role}</p></div><dl>${T.steps.map(([n,d],i)=>`<dt>דרגה ${i+2} · ${n}</dt><dd>${d}</dd>`).join('')}<dt>${T.ab[0]}</dt><dd>${T.ab[1]}</dd><dt>על גג</dt><dd>${HIGH[k]}</dd></dl></li>`; }).join(''); }
function homeInputs(){ $('nBase').onclick=()=>village(true); $('nLib').onclick=()=>{ listLib(); sheet('lib'); }; $('nHow').onclick=()=>sheet('how'); $('nMap').onclick=()=>{ listMaps(); sheet('maps'); }; $('mL').onclick=e=>{ const b=e.target.closest('[data-m]'); if(b&&!b.disabled) goArena(+b.dataset.m); }; $('nPlay').onclick=()=>$('sA').click(); $('sH').onclick=goHome; $('hSnd').onclick=()=>{ mute=!mute; homeHud(); ui(); };
  for(const s of ['lib','how','maps']) $(s).onclick=e=>{ if(e.target===$(s)||e.target.closest('[data-x]')) sheet(); }; addEventListener('keydown',e=>{ if(e.key==='Escape'){ sheet(); if(mode!=='play') village(false); } }); }
function ui(){ document.body.classList.toggle('fight',mode==='play'&&S.run); pauseHud(); progHud();
  document.body.classList.toggle('menu',mode!=='play'); document.body.classList.toggle('boss',foes.some(e=>e.boss&&alive(e)));
  const on=mode==='play'; $('go').hidden=!on||S.run; $('tray').hidden=!!(sel||moving||roofSel); $('rf').hidden=!roofSel; if(roofSel){ const p=roofPrice(); $('rfB').querySelector('b').innerHTML=COIN+p; $('rfB').dataset.c=p; } $('info').hidden=!sel; $('mv').hidden=!moving; $('cL').hidden=!camOpen;
  $('wv').innerHTML=waveOf(S.wave).map(([k,n])=>`<span title="${FOES[k].name}"><img src="${icons[k]||''}" alt="">${n}</span>`).join(''); $('wv').setAttribute('aria-label','בגל הבא: '+waveOf(S.wave).map(([k,n])=>n+' '+FOES[k].name).join(', '));
  document.querySelectorAll('.card').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===pick));
  const t=baseSel?`מקלע הגג, דרגה ${gunLv()}: ${VILLAGE.gun.does(gunLv())}. משדרגים ב״הבסיס שלי״.`:heroSel?'לחצו על המקום שאליו הגיבור ילך':moving?`בחרו משבצת חדשה: ${TOWERS[moving.k].name}. ${S.run?'באמצע גל המגֵן חוזר להילחם אחרי 2.5 שניות.':'ההעברה חינם.'}`:pick?`${TOWERS[pick].role} ${reach(pick)}.`:cell?(isRoof(...cell)?'בחרו מגֵן לגג. הפנתר והמגן פוגעים משם גם במעופפים':'בחרו מגֵן למשבצת המסומנת'):camOpen&&!sel&&!hoverPC?'גרירה מזיזה, צביטה מקרבת, סיבוב שתי אצבעות מסובב, ושתיהן יחד למעלה או למטה משנות גובה':on&&!towers.length?'בחרו מגֵן ואז משבצת ליד השביל':''; $('tip').hidden=!t; $('tip').textContent=t;
  $('bP').innerHTML='<svg viewBox="0 0 24 24"><path fill="#fff" d="M5 4h5v16H5zM14 4h5v16h-5z"/></svg>';
  $('bM').innerHTML=`<svg viewBox="0 0 24 24"><path fill="#fff" d="M3 9h4l6-5v16l-6-5H3z"/><path fill="none" stroke="${mute?'#ff5a6e':'#fff'}" stroke-width="2.600" stroke-linecap="round" d="${mute?'m16 9 5 6m0-6-5 6':'M16.500 8.500a5 5 0 0 1 0 7'}"/></svg><span>צליל</span><em>${mute?'כבוי':'פועל'}</em>`; $('bS').textContent='x'+speed; $('bS').setAttribute('aria-label','מהירות '+speed);
  $('hero').hidden=!on; heroHud(true); info(true); hud(); marks(); requestAnimationFrame(()=>{ fit(); reveal(); });
}
let hKey=''; function heroHud(force){ if(!hero||mode!=='play') return; const s=hero, k=[Math.ceil(s.hp/s.max*20),Math.ceil(s.dead),...s.cd.map(Math.ceil),heroSel].join(); if(!force&&k===hKey) return; hKey=k; $('hP').setAttribute('aria-pressed',heroSel); $('hP').classList.toggle('off',s.dead>0); $('hB').style.width=(s.dead?0:clamp(s.hp/s.max,0,1)*100)+'%'; $('hT').textContent=s.dead?Math.ceil(s.dead):''; ['h0','h1'].forEach((id,i)=>{ const c=Math.ceil(s.cd[i]); $(id).disabled=c>0||s.dead>0; $(id).querySelector('b').textContent=c||''; }); }
$('hP').onclick=pickHero; $('h0').onclick=()=>heroAct(0); $('h1').onclick=()=>heroAct(1);
const fitLogo=()=>$('logo').querySelectorAll('g>g').forEach((o,i)=>{ const t=o.querySelector('text'), w=t.getComputedTextLength(); if(w) o.setAttribute('font-size',Math.min(i?122:128,parseFloat(o.getAttribute('font-size'))*(i?300:356)/w)); }); document.fonts?.ready.then(fitLogo); document.fonts?.load("700 100px Karantina",'קו').then(fitLogo).catch(()=>{});
/* ---------- the village: permanent upgrades ---------- */
let wasP=false;
function village(open){ const o=!$('vil').hidden; if(open===o) return; $('vil').hidden=!open; document.body.classList.toggle('invil',open); if(open){ wasP=paused; if(mode==='play') paused=true; heroSel=false; listVil(); pauseHud(); $('vX').focus(); } else { if(mode==='play') paused=wasP; baseBadge(); ui(); } }
const affordable=()=>Object.keys(VILLAGE).filter(k=>vil[k]<VIL_MAX&&vil.gem>=VIL_COST[vil[k]-1]).length;
function baseBadge(){ homeHud(); const n=affordable(); $('sC').innerHTML='הבסיס שלי'+(n?`<span class="num" aria-label="${n} שדרוגים זמינים">${n}</span>`:''); $('bV').querySelector('em').textContent=n?(n===1?'שדרוג זמין':n+' שדרוגים זמינים'):''; }
let pmOn=false; function pauseHud(){ const on=mode==='play'&&paused&&$('vil').hidden; if(on===pmOn) return; pmOn=on; $('pm').hidden=!on; if(on){ baseBadge(); $('pC').focus({preventScroll:true}); } else quitOff(); }
const vilIcon=k=>icons[k+(pens(k).length||'')]||icons[k];
function listVil(){ $('vG').textContent=vil.gem; $('vL').innerHTML=Object.keys(VILLAGE).map(k=>{ const u=VILLAGE[k],l=vil[k],c=VIL_COST[l-1],top=l>=VIL_MAX,can=!top&&vil.gem>=c,a=u.st(l),b=top?a:u.st(l+1); return `<li class="${can?'can':''}"><img src="${vilIcon(k)}" alt=""><h3>${u.name}</h3><div class="lv" role="img" aria-label="דרגה ${l} מתוך ${VIL_MAX}">${[1,2,3,4,5].map(i=>`<i class="${i<=l?'on':''}"></i>`).join('')}</div><dl>${a.map(([n,v],i)=>`<div><dt>${n}</dt><dd><bdi dir="ltr">${v}</bdi>${b[i][1]!==v?`<span aria-label="יעלה ל">←</span><em><bdi dir="ltr">${b[i][1]}</bdi></em>`:''}</dd></div>`).join('')}</dl><button data-u="${k}" ${can?'':'disabled'} aria-label="שדרוג ${u.name}${top?', דרגה מלאה':`, ${c} יהלומים`}">${top?'הושלם':`<span>${can?'שדרוג':'חסרים '+(c-vil.gem)}</span><b>${GEM}${can?c:''}</b>`}</button></li>`; }).join(''); }
$('vL').onclick=e=>{ const b=e.target.closest('[data-u]'); if(!b) return; const k=b.dataset.u,c=VIL_COST[vil[k]-1]; if(!(vil.gem>=c)||vil[k]>=VIL_MAX) return; vil.gem-=c; vil[k]++; saveVil(); snd('up');
  if(TOWERS[k]) towers.filter(t=>t.k===k).forEach(t=>{ stat(t); t.pop=1; }); if(k==='hero'&&hero){ const f=hero.hp/hero.max; hero.max=HERO.hp*boost('hero',.2); hero.hp=hero.max*f; hero.dmg=HERO.dmg*boost('hero',.18); } if(k==='home'&&mode==='play'){ S.max+=3; S.lives+=3; save(); } listVil(); const li=$('vL').querySelector(`[data-u="${k}"]`); li.closest('li').classList.add('up1'); (li.disabled?$('vX'):li).focus({preventScroll:true}); };
$('vX').onclick=()=>village(false); $('bV').onclick=$('sC').onclick=()=>village(true);
let quitT=0; const quitOff=()=>{ clearTimeout(quitT); quitT=0; $('bQ').classList.remove('sure'); $('bQ').querySelector('span').textContent='סיום הקרב'; };
$('bQ').onclick=()=>{ if(mode!=='play') return; if(!quitT){ $('bQ').classList.add('sure'); $('bQ').querySelector('span').textContent='בטוח? לוחצים שוב לסיום'; quitT=setTimeout(quitOff,3500); return; } quitOff(); paused=false; end(false,true); };
$('pC').onclick=()=>{ paused=false; ui(); }; $('cX').onclick=e=>{ e.stopPropagation(); snd('ui'); camOpen=false; try{ localStorage.setItem('island-td-cam','0'); }catch(_){} ui(); }; addEventListener('keydown',e=>{ if(e.key==='Escape'&&!$('vil').hidden){ e.stopImmediatePropagation(); village(false); } },true);
const LOCK='<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2.600" d="M8 11V7.500a4 4 0 0 1 8 0V11"/><path fill="currentColor" d="M5 10.500h14V21H5z"/></svg>', DONE='<svg viewBox="0 0 24 24"><path fill="none" stroke="#7dffb0" stroke-width="4" stroke-linecap="round" d="m5 13 4.500 4.500L19 7"/></svg>';
const working=t=>performance.now()-(t.upAt??-9e9)<900; // a step has to finish before the next one opens
let infoKey='', infoStep='', hinted=false; function info(force){
  const t=sel; if(!t) return; if(!hinted){ hinted=true; try{ if(!localStorage.getItem('island-td-tip')){ localStorage.setItem('island-td-tip','1'); banner('יכולת מיוחדת','הכפתור הכחול מפעיל אותה'); } }catch(e){} } const T=TOWERS[t.k], cd=Math.ceil(Math.max(0,t.abT)), w=working(t), step=t.lv+'|'+w, key=cd+'|'+step; if(!force&&key===infoKey) return; const full=force||step!==infoStep; infoKey=key; infoStep=step;
  const ab=$('info').querySelector('.ab'), abT=cd?`עוד ${cd} שניות`:'הפעלה'; if(!full&&ab){ ab.disabled=cd>0; ab.querySelector('b').textContent=abT; return; }
  const opt=()=>{ if(t.lv>=3) return `<div class="st full"><img alt="" src="${icons[t.k+'a3']}"><div><h3>כל השדרוגים נקנו</h3><small>המגֵן בדרגה הגבוהה ביותר</small></div>${DONE}</div>`; const n=t.lv+1, c=upCost(t.k,t.lv), [nm,ds]=T.steps[t.lv], af=T.steps[t.lv+1];
    return `<button class="st next${w?' wait':''}${!w&&t.fresh?' open':''}" ${w?'disabled':`data-p="a" data-c="${c}"`} aria-label="שדרוג: ${nm}. ${ds}. ${w?'בבנייה':c+' זהב'}"><img alt="" src="${icons[t.k+'a'+n]}"><div><h3>${nm}</h3><small>${ds}</small>${af?`<small class="la">אחר כך: ${af[0]}</small>`:''}</div><b>${w?'בבנייה':COIN+c}</b></button>`; };
  const act=document.activeElement?.dataset?.p; $('info').innerHTML=`<header><h2>${T.name}<span><i class="pips" role="img" aria-label="דרגה ${t.lv+1} מתוך 4">${[0,1,2,3].map(n=>`<i class="${n<=t.lv?'on':''}"></i>`).join('')}</i>${WING(t.k,t.hi)}${T.air||t.hi?'קרקע ואוויר':'קרקע בלבד'}</span></h2><button id="sell">מכירה ${Math.floor(t.spent*.7)}</button><button id="move">העברה</button><button class="ic" id="cls" aria-label="סגירה"><svg viewBox="0 0 24 24"><path stroke="#fff" stroke-width="3.500" stroke-linecap="round" d="m5 5 14 14M19 5 5 19"/></svg></button></header>${t.hi?`<p class="hi"><b>על גג:</b> טווח גדול יותר, ו${HIGH[t.k]}</p>`:''}<div id="ups"><button class="up ab" ${cd?'disabled':''}><span>${T.ab[0]}</span><small>${T.ab[1]}</small><b>${abT}</b></button>${opt()}</div>`; hud(); if(act) $('info').querySelector(`[data-p="${act}"]`)?.focus();
}
$('info').onclick=e=>{ const b=e.target.closest('button'); if(!b) return; if(b.id==='sell'){ if(b.classList.contains('sure')) sell(); else { b.classList.add('sure'); b.textContent='למכור?'; setTimeout(()=>{ if(b.isConnected&&sel){ b.classList.remove('sure'); b.textContent='מכירה '+Math.floor(sel.spent*.7); } },3000); } } else if(b.id==='move'){ moving=sel; sel=null; hover=null; ui(); } else if(b.id==='cls'){ sel=null; ui(); } else if(b.dataset.p){ if(!working(sel)) upgrade(b.dataset.p); } else useAbility(sel); };
$('tray').onclick=e=>{ const b=e.target.closest('.card'); if(b) choose(b.dataset.k); };
function choose(k){ if(mode!=='play') return; sel=moving=roofSel=null; heroSel=baseSel=false; if(cell&&S.gold>=TOWERS[k].cost) return buy(k,...cell); pick=pick===k?null:k; ui(); }
$('rfB').onclick=unlockRoof; $('rfX').onclick=()=>{ roofSel=null; ui(); }; $('mvX').onclick=()=>{ sel=moving; moving=null; ui(); }; $('bG').onclick=startWave; document.addEventListener('click',e=>{ if(e.target.closest('button')) snd('ui'); });
$('bS').onclick=()=>{ speed=speed===1?2:speed===2?3:1; ui(); };
$('bP').onclick=()=>{ if(mode==='play'){ paused=!paused; ui(); } };
$('bM').onclick=()=>{ mute=!mute; ui(); };

/* ---------- scene ---------- */
let blocks=[],ruins=[],keep,heroM,rangeM,cellM,ghosts={},pads,off=[0,0],emb,fires=[],vortex,dot;
const glow=(x,y,z,c,s,o=1)=>{ const m=new THREE.Sprite(new THREE.SpriteMaterial({map:dot,color:c,blending:THREE.AdditiveBlending,transparent:true,opacity:o,depthWrite:false,fog:false})); m.position.set(x,y,z); m.scale.setScalar(s); scene.add(m); return m; };
function tex(w,h,f,rep){ const c=document.createElement('canvas'); c.width=w; c.height=h; f(c.getContext('2d')); const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; if(rep) t.wrapS=t.wrapT=THREE.RepeatWrapping; return t; }
function world(){
  const city=!AI, K=ARENA.sky||{bg:'#cfb3b4',hemi:'#c9d3ff',low:'#a08a86',hi:1.08,sun:'#ffc98c',si:2.75,env:'#e6dbd6',rim:.45}; scene=new THREE.Scene(); cam=new THREE.PerspectiveCamera(32,1,1,160); scene.fog=new THREE.Fog(K.bg,22,48); scene.background=new THREE.Color(K.bg);
  dot=tex(64,64,c=>{ const r=c.createRadialGradient(32,32,0,32,32,32); r.addColorStop(0,'#fff'); r.addColorStop(.3,'#ffffff70'); r.addColorStop(1,'#fff0'); c.fillStyle=r; c.fillRect(0,0,64,64); });
  const env=skyEnv(K); FX.spots=[]; FX.pts=FX.cones=null; FX.u.uWet.value=1;
  const pm=new THREE.PMREMGenerator(ren); scene.environment=pm.fromScene(env,.008).texture;
  scene.add(new THREE.HemisphereLight(K.hemi,K.low,K.hi)); sun=new THREE.DirectionalLight(K.sun,K.si); sun.position.set(CX+9,11.5,CZ+5.5); sun.target.position.set(CX,0,CZ); sun.castShadow=true; sun.shadow.mapSize.set(2560,2560); Object.assign(sun.shadow.camera,{left:-11,right:11,top:10.5,bottom:-10.5,near:1,far:38}); sun.shadow.normalBias=.02; sun.shadow.bias=-.0004; scene.add(sun,sun.target);
  const rim=new THREE.DirectionalLight('#bcd4ff',K.rim); rim.position.set(-8,6,-6); scene.add(rim); for(let k=0;k<3;k++){ const l=new THREE.PointLight('#fff',0,6,1.6); scene.add(l); lamps.push(l); }
  const O=(m,n)=>{ const i=new THREE.InstancedMesh(m[0],m[1],n); i.frustumCulled=false; return i; }, d=D();
  // painted city floor: asphalt, pavements, crossings and the paved lot the battle is fought on
  let sd=7; const q=()=>(sd=(sd*16807)%2147483647)/2147483647, soft=(c,x,y,r,col)=>{ const k=c.createRadialGradient(x,y,0,x,y,r); k.addColorStop(0,col+'cc'); k.addColorStop(.6,col+'77'); k.addColorStop(1,col+'00'); c.fillStyle=k; c.fillRect(x-r,y-r,r*2,r*2); };
  const mid=[]; gates().forEach((_,w)=>{ for(let s=0;s<LEN;s+=.1) mid.push(at(s,0,w)); }); const clear=(x,z,r)=>!mid.some(p=>Math.hypot(p.x-x,p.z-z)<r); // off the road
  const far=tex(512,512,c=>{ c.fillStyle='#868a94'; c.fillRect(0,0,512,512); for(let i=0;i<8;i++) for(let k=0;k<8;k++){ c.fillStyle=(i+k)%2?'#8d919b':'#828690'; c.fillRect(i*64+2,k*64+2,60,60); } c.fillStyle='#5c606c'; c.fillRect(0,0,512,86); c.fillRect(0,0,86,512); c.fillStyle='#e8e2d2'; for(let i=0;i<8;i++){ c.fillRect(100+i*56,40,28,5); c.fillRect(40,100+i*56,5,28); } },true); far.repeat.set(20,20);
  const flat=(t,w,h,y,o)=>{ const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),floorMat({map:t,...o},0,w===120)); m.rotation.x=-R; m.position.set(CX,y,CZ); m.receiveShadow=true; t.anisotropy=8; scene.add(m); return m; };
  // pieces that repeat are instanced
  const many=(n,l,to=scene,plain=0)=>{ if(!l.length) return; smoothN(G3[n]); for(const mt of plain?[MAT]:[MAT,inkMat.a||(inkMat.a=ink())]){ const i=O([G3[n],mt],l.length); l.forEach(([x,z,s,a],k)=>{ d.position.set(x,0,z); d.rotation.set(0,a,0); d.scale.setScalar(s); d.updateMatrix(); i.setMatrixAt(k,d.matrix); }); if(mt===MAT){ i.receiveShadow=true; i.castShadow=to===scene; } to.add(i); } d.rotation.set(0,0,0); d.scale.setScalar(1); };
  if(city){ flat(far,120,120,-.012);
  const M=6, P=80; flat(tex((COLS+2*M)*P,(ROWS+2*M)*P,c=>{ const X=(COLS+2*M)*P,Y=(ROWS+2*M)*P, px=v=>(v+.5+M)*P, box=(x0,z0,x1,z1,col)=>{ c.fillStyle=col; c.fillRect(px(x0),px(z0),(x1-x0)*P,(z1-z0)*P); };
    c.fillStyle='#8a8e98'; c.fillRect(0,0,X,Y); for(let a=-M;a<COLS+M;a++) for(let r=-M;r<ROWS+M;r++) if((a+r)%2) box(a-.48,r-.48,a+.48,r+.48,'#9195a0');
    const ringR=(w,col,dash)=>{ c.strokeStyle=col; c.lineWidth=w*P; c.setLineDash(dash||[]); c.lineJoin='round'; c.lineCap='butt'; c.strokeRect(px(-5.35),px(-5.35),25.5*P,18.1*P); c.setLineDash([]); }, ave=[[3.2,-6.5,-5.35],[13,-6.5,-5.35],[3.2,12.75,16.5],[12,12.75,16.5]];
    for(const [w,col] of [[1.98,'#c9c8c4'],[1.86,'#8a8d95'],[1.76,'#5b606d']]){ ringR(w,col); for(const [x,a,b] of ave) box(x-w/2,a,x+w/2,b,col); box(-6.5,2-w/2,-5.35,2+w/2,col); } ringR(1.6,'#626875'); for(const [x,a,b] of ave) box(x-.8,a,x+.8,b,'#626875'); box(-6.5,1.2,-5.35,2.8,'#626875');
    ringR(.05,'#f1ead8',[30,26]); for(const [x,a,b] of ave) for(let z=a+.2;z<b-1.3;z+=.7) box(x-.025,z,x+.025,z+.38,'#f1ead8');
    const zebra=(x,z,al)=>{ for(let i=-3;i<=3;i++) al?box(x-.28,z+i*.22-.07,x+.28,z+i*.22+.07,'#efe9dc'):box(x+i*.22-.07,z-.28,x+i*.22+.07,z+.28,'#efe9dc'); }; for(const [x] of ave.slice(2)) zebra(x,14,0); for(const x of [0,8,16]) zebra(x,12.75,1); for(const z of [3.6,.4]) zebra(-5.35,z,0);
    for(let i=0;i<9;i++) box(4+i*.95,11.1,4.03+i*.95,11.75,'#efe9dc'); // parking bays along the lot
    box(-.86,-.86,COLS-.14,ROWS-.14,'#cfcdc6'); box(-.76,-.76,COLS-.24,ROWS-.24,'#9fa3ac');
    for(let a=0;a<COLS;a++) for(let r=0;r<ROWS;r++){ box(a-.485,r-.485,a+.485,r+.485,(a+r)%2?'#b4b8c0':'#aaaeb7'); c.strokeStyle='rgba(255,250,235,.22)'; c.lineWidth=2; c.strokeRect(px(a-.47),px(r-.47),.94*P,.94*P); if(q()<.3){ c.fillStyle='rgba(98,94,100,.16)'; c.beginPath(); c.ellipse(px(a+(q()-.5)*.6),px(r+(q()-.5)*.6),10+q()*20,8+q()*14,q()*3,0,7); c.fill(); } }
    for(let i=0;i<34;i++){ let x=px(q()*COLS-.5),y=px(q()*ROWS-.5),an=q()*6.3; c.strokeStyle='rgba(92,88,96,.55)'; c.lineWidth=2.2; c.lineJoin='round'; c.beginPath(); c.moveTo(x,y); for(let k=0;k<5;k++){ x+=Math.cos(an)*8; y+=Math.sin(an)*8; an+=(q()-.5)*1.8; c.lineTo(x,y); } c.stroke(); }
    for(const [x,z] of [[2,7],[6,5],[10,6],[14,4],[6,9],[1,0],[13,0]]){ c.fillStyle='#77767d'; c.beginPath(); c.arc(px(x+.2),px(z-.15),13,0,7); c.fill(); c.strokeStyle='#5f5e66'; c.lineWidth=2.5; c.stroke(); c.beginPath(); for(let k=-1;k<2;k++){ c.moveTo(px(x+.2)-8,px(z-.15)+k*5); c.lineTo(px(x+.2)+8,px(z-.15)+k*5); } c.stroke(); }
    for(let i=0;i<22;i++) soft(c,px(q()*COLS),px(q()*ROWS),40+q()*70,['#c0c3c8','#9599a3'][i%2]);
    box(COLS-.3,END[1]-1.9,COLS+3.1,END[1]+1.9,'#9498a1'); c.strokeStyle='#e9b83a'; c.lineWidth=5; c.setLineDash([16,12]); c.strokeRect(px(COLS-.2),px(END[1]-1.8),3.2*P,3.6*P); c.setLineDash([]);
    const line=(w,col,ox=0,oy=0)=>{ c.strokeStyle=col; c.lineWidth=w*P; c.lineJoin='round'; c.lineCap=c.getLineDash().length?'butt':'round'; c.beginPath(); c.moveTo(px(-4.6)+ox,px(WAY[0][1])+oy); for(const [a,b] of WAY.slice(1)) c.lineTo(px(a)+ox,px(b)+oy); c.lineTo(px(COLS-.4)+ox,px(END[1])+oy); c.stroke(); };
    line(1.02,'rgba(60,56,70,.35)',0,5); line(.97,'#7b7c84'); line(.94,'#dcdad2'); c.setLineDash([3,26]); line(.94,'#8d8f97'); c.setLineDash([]); line(.8,'#3f434e'); line(.77,'#515764'); line(.6,'#59606e'); line(.3,'rgba(112,118,132,.4)');
    for(let i=0;i<46;i++){ const p=at(q()*LEN,(q()-.5)*.5), w=12+q()*22, hh=10+q()*15; c.fillStyle=q()<.5?'rgba(60,64,76,.75)':'rgba(116,122,136,.35)'; c.beginPath(); c.roundRect(px(p.x)-w/2,px(p.z)-hh/2,w,hh,6); c.fill(); }
    for(let i=0;i<34;i++){ const p=at(q()*LEN,(q()-.5)*.6); let x=px(p.x),y=px(p.z),an=q()*6.3; c.strokeStyle='rgba(38,41,51,.85)'; c.lineWidth=2.2; c.lineJoin='round'; c.beginPath(); c.moveTo(x,y); for(let k=0;k<5;k++){ x+=Math.cos(an)*7; y+=Math.sin(an)*7; an+=(q()-.5)*1.7; c.lineTo(x,y); } c.stroke(); }
    c.setLineDash([22,20]); line(.055,'#f3c73c'); c.setLineDash([]); for(const s of [6.4,16.2,26,33]){ const p=at(s), v=Math.abs(Math.sin(p.a))>.5; for(let i=-2;i<=2;i++) v?box(p.x-.24,p.z+i*.155-.05,p.x+.24,p.z+i*.155+.05,'#efe9dc'):box(p.x+i*.155-.05,p.z-.24,p.x+i*.155+.05,p.z+.24,'#efe9dc'); }
    c.globalCompositeOperation='destination-out'; const F=2.6*P; for(const [x0,y0,x1,y1] of [[0,0,F,0],[X,0,X-F,0],[0,0,0,F],[0,Y,0,Y-F]]){ const k=c.createLinearGradient(x0,y0,x1,y1); k.addColorStop(0,'#000'); k.addColorStop(1,'#0000'); c.fillStyle=k; c.fillRect(0,0,X,Y); } }),COLS+2*M,ROWS+2*M,0,{transparent:true,depthWrite:false});
  // scattered pieces, merged or instanced
  // tall blocks stand on all four sides; the side the camera looks from is folded away so nothing hides the fight
  blocks=[]; const side=[[],[],[],[]], low={shop0:[],shop1:[],car0:[],car1:[],car2:[],car3:[],stree:[],dump:[],block:[],light:[]}, street=(v,a)=>a.some(k=>Math.abs(v-k)<2.05);
  for(let k=0;k<4;k++) for(let row=0;row<4;row++){ const ew=k<2, back=k===0||k===2, D=back?(row?4.95+row*2.75:1.65):(k===1?5.6:4.95)+row*2.75, w0=-6-row*2.4, w1=(ew?ROWS:COLS)+6+row*2.4; for(let v=w0;v<w1;v+=2.62){ const o=v+(q()-.5)*.24; if(back&&!row&&(o<-1||o>(ew?ROWS+.6:COLS+3))) continue; if(street(o,k===0?[WAY[0][1]]:k===2?(row?[3.2,13]:[]):k===3?[3.2,12]:[])) continue; const x=k===0?-.7-D:k===1?COLS+2.6+D-1.3:o, z=k===2?-.7-D:k===3?ROWS-.3+D:o, y=q(), n=row===0?(y<.3?0:y<.55?4:y<.75?2:y<.9?5:1):row===1?(y<.35?2:y<.7?1:y<.85?0:5):(y<.55?3:y<.8?1:2), s=(row>1?1.12:1)*(.94+q()*.14); if(!ew&&row<3&&(x<-4.6-row*1.2||x>COLS+5+row)&&q()<.5) continue; side[k].push([n,x,z,back&&!row?.92:s,back&&!row?(ew?R:0):Math.floor(q()*4)*R,row]); if(n===5&&row<2) ruins.push([x,2.3*s,z,k]); } }
  side.forEach((l,k)=>{ const g=new THREE.Group(); g.k=1; scene.add(g); blocks.push(g); for(let n=0;n<6;n++) for(const f of [0,1]) many('bld'+n,l.filter(e=>e[0]===n&&(e[5]>1)==!!f).map(e=>e.slice(1)),g,f); });
  for(let i=0;i<9;i++) if(q()<.78) low['car'+[0,1,3,2,1,3,0,2,1][i]].push([4.5+i*.95,11.45,1,q()<.5?0:2*R]); for(const [x,z,a] of [[-5,7.4,0],[-5.75,4.6,2*R],[9.5,-5,R],[1.2,-5.75,-R],[5,12.35,R],[9.6,13.15,-R],[14.6,12.3,R],[2,13.1,-R],[19.7,3,0],[20.5,11,2*R]]) low['car'+Math.abs(Math.round(x*3+z))%4].push([x,z,1,a+(q()-.5)*.16]);
  low.stree.push([-1.5,-1.5,1,0],[-3.4,3.35,1,0],[-3.4,.7,1,0]); for(const x of [1,2.6,14.4]) low.stree.push([x,11.35,1,0]); for(const [x,z,a] of [[-4.2,3.1,R],[-4.2,.9,R],[13.6,11.5,Math.PI]]) low.light.push([x,z,1,a]);
  DECOR.tree.forEach(([c,r],i)=>low[i%2?'dump':'stree'].push([c,r,1.05,i*.8])); low.block.push([...DECOR.rock[1],1,.3],[-1.35,2.75,.9,R],[-1.35,1.1,.9,R],[17,5.2,1,.1],[18.4,5.3,1,-.1]); for(const k in low) many(k,low[k]); }
  else [,harborWorld,stationWorld,coreWorld][AI]({tex,flat,many,q,soft,clear,O});
  roofG=ROOFS.map(([c,r])=>{ const g=new THREE.Group(), o={c,r}; g.position.set(c,0,r); for(const [n,k] of [[city?'roofB':ARENA.roof||'portB','b'],['roofOk','ok'],['roofLock','lock'],['roofBad','bad']]) g.add(o[k]=mk(n)); scene.add(g); return o; }); syncRoofs();
  const fence=[], post=(x,z)=>fence.push({geo:Bev(.08,.4,.08,.015),mat:'plank2',mx:mtx([x,.18,z])},{geo:Bev(.1,.035,.1,.01),mat:'orange',mx:mtx([x,.395,z])}); // guard rail round the building ground
  for(const [x0,z0,x1,z1] of [...(AI!==1?[[-.72,-.72,COLS-.28,-.72]]:[[-.72,-.72,8.3,-.72],[10.7,-.72,COLS-.28,-.72]]),[-.72,ROWS-.28,COLS-.28,ROWS-.28],[-.72,WAY[0][1]+1.3,-.72,ARENA.way2?ARENA.way2[0][1]-1.3:ROWS-.28],...(ARENA.way2?[[-.72,ARENA.way2[0][1]+1.3,-.72,ROWS-.28]]:[]),[COLS-.28,-.72,COLS-.28,END[1]-1.6],[COLS-.28,END[1]+1.6,COLS-.28,ROWS-.28],[-.72,-.72,-.72,WAY[0][1]-1.3]]){ if(z1-z0<.5&&Math.abs(x1-x0)<.1) continue; const l=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(l/1.02)),al=Math.abs(x1-x0)>.1; for(let i=0;i<=n;i++){ post(x0+(x1-x0)*i/n,z0+(z1-z0)*i/n); if(i<n) for(const [y,t,k] of [[.27,.13,'steel'],[.27,.035,'plank2']]) fence.push({geo:Bev(al?l/n:k==='steel'?.045:.06,t,al?(k==='steel'?.045:.06):l/n,.012),mat:k,mx:mtx([x0+(x1-x0)*(i+.5)/n,y,z0+(z1-z0)*(i+.5)/n])}); } }
  const blades=[]; for(let i=0;i<150;i++){ const p=at(q()*LEN,(q()<.5?-1:1)*(.51+q()*.07),i&1); if(!clear(p.x,p.z,.5)||WET.has(Math.round(p.x)+','+Math.round(p.z))||WET.size&&p.x>8.3&&p.x<10.7&&p.z<5.7) continue; if(q()<.8) blades.push({geo:Ico(.035+q()*.04,1),mat:q()<.5?'rock':'conc',mx:mtx([p.x,.02,p.z],[q()*3,q()*3,0],[1,.8,1])}); else for(const k of [-1,0,1]) blades.push({geo:Cone(.02,.1+q()*.09,4),mat:k?'leafB':'leafC',mx:mtx([p.x+k*.03,.05,p.z+(q()-.5)*.03],[(q()-.5)*.5,0,-k*.35])}); }
  for(const l of [fence,blades]){ G3.tmp=toGeo(geoOf(l)); const o=mk('tmp'); if(l===blades){ o.children[0].castShadow=false; o.remove(o.children[1]); } scene.add(o); }
  const put=(n,c,r,s=1,a=rnd(6),to=scene)=>{ const m=mk(n); m.position.set(c,0,r); m.rotation.y=a; m.scale.setScalar(s); to.add(m); return m; };
  put('camp',...DECOR.rock[0],1,0); for(const [,z] of gates()) put('gate',-.4,z,1.1,R).position.y=-.1; vortex=new THREE.Mesh(new THREE.CircleGeometry(.62,40),new THREE.ShaderMaterial({side:THREE.DoubleSide,transparent:true,uniforms:{t:{value:0}},vertexShader:'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',fragmentShader:'varying vec2 u; uniform float t; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); } void main(){ float r=length(u),a=atan(u.y,u.x)+t*1.6+3.5/(r+.25); vec2 p=vec2(cos(a),sin(a))*r*4.; float v=n(p+t)*.6+n(p*2.6-t*1.7)*.4; vec3 c=mix(vec3(.03,.0,.08),vec3(.75,.16,1.7),smoothstep(.35,.8,v))+vec3(1.4,.7,2.4)*pow(v,7.)*4.+vec3(.8,.2,1.8)*smoothstep(.75,1.,r); gl_FragColor=vec4(c,smoothstep(1.,.96,r)); }'})); vortex.rotation.y=R; vortex.position.set(-.33,.62,WAY[0][1]); scene.add(vortex); gates().forEach(([,z],i)=>{ glow(-.3,.7,z,'#a24dff',2.2,.35); if(i){ const v=vortex.clone(); v.position.z=z; scene.add(v); } });
  keep=new THREE.Group(); keep.position.set(END[0]+1.55,0,END[1]); keep.rotation.y=-R; scene.add(keep); for(const n of ['home','homeRoof','homeCrack','homeRuin','home3','home5','radar']) keep[n]=put(n,0,0,1,0,keep); keep.radar.position.set(.32,1.68,-.36); put('gunBase',0,.42,1.25,0,keep).position.y=1.02; keep.top=new THREE.Group(); keep.top.scale.setScalar(1.25); keep.add(keep.top); for(const n of ['gun1','gun3','gun5']) keep.top[n]=put(n,0,0,1,0,keep.top);
  put('box0',END[0]+2,END[1]-3.6,1,.25); put('box1',END[0]+3.1,END[1]-2.7,1,1.2); for(const [x,z,a] of AI===2?[[-.95,3.4,R],[-.95,6.6,R],[4,-.95,0],[11.5,-.95,0],[4,ROWS-.05,Math.PI],[11,ROWS-.05,Math.PI],[COLS-.05,2.5,-R]]:AI!==1?[[-.95,5.5,R],[-.95,9.5,R],[4,-.95,0],[11.5,-.95,0],[4,ROWS-.05,Math.PI],[11,ROWS-.05,Math.PI],[COLS-.05,2.5,-R]]:[[-.95,2.5,R],[-.95,6.6,R],[3,-.95,0],[13,-.95,0],[4,ROWS-.05,Math.PI],[10,ROWS-.05,Math.PI],[COLS-.05,1.5,-R]]) { put('lamp',x,z,1,a); street(x,z,a); }
  gates().forEach(([,z])=>spot(.25,.75,z,'#a24dff',AI===2?1.7:2.6,0)); spot(END[0]+.7,.7,END[1],'#6fd0ff',.7,0);
  const ep=[]; for(let k=0;k<45;k++) ep.push(rnd(COLS+5,-6),rnd(4,.2),rnd(ROWS+4,-5)); emb=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(ep,3)),new THREE.PointsMaterial({map:dot,color:ARENA.night?'#c58aff':'#ffb06a',size:.06,transparent:true,opacity:.8,depthWrite:false})); emb.frustumCulled=false; scene.add(emb);
  pads=O([new THREE.PlaneGeometry(.84,.84).rotateX(-R),new THREE.MeshBasicMaterial({color:'#fffbd0',transparent:true,opacity:.34,depthWrite:false})],COLS*ROWS); pads.visible=false; pads.renderOrder=3; scene.add(pads);
  rangeM=new THREE.Group(); [[new THREE.CircleGeometry(1,40),.14],[new THREE.RingGeometry(.97,1,48),.95]].forEach(([g,o])=>{ const m=new THREE.Mesh(g.rotateX(-R),new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:o,depthWrite:false})); m.renderOrder=4; rangeM.add(m); }); rangeM.position.y=.05; // drawn after the painted meadow, which is transparent too
  scene.add(rangeM);
  heroM=new THREE.Mesh(new THREE.RingGeometry(.8,1,32).rotateX(-R),new THREE.MeshBasicMaterial({color:'#ffd84a',transparent:true,opacity:.95,depthWrite:false})); scene.add(heroM);
  cellM=new THREE.Mesh(new THREE.RingGeometry(.54,.64,4).rotateZ(Math.PI/4).rotateX(-R),new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,depthWrite:false})); cellM.renderOrder=5; cellM.position.y=.06; scene.add(cellM);
  beamM=O([Box(1,1,1),new THREE.MeshBasicMaterial({fog:false})],NB); haloM=O([Box(1,1,1),new THREE.MeshBasicMaterial({transparent:true,opacity:.6,depthWrite:false,fog:false})],NB); [beamM,haloM].forEach(m=>{ m.setColorAt(0,COL().set('#fff')); m.count=0; scene.add(m); }); initFx(); initBits(); mapLights(AI); airFx(['city','harbor','station','core'][AI]);
  KEYS.forEach(k=>{ const g=mk(k),t=mkTop(k); g.add(t); g.tp=t; g.visible=false; scene.add(g); ghosts[k]=g; });
}
function marks(){ if(!pads) return; pads.visible=!!(pick||moving)&&mode==='play'; if(!pads.visible) return; let n=0; const d=D(); d.rotation.set(0,0,0); d.scale.set(1,1,1); for(let c=0;c<COLS;c++) for(let r=0;r<ROWS;r++) if(canBuild(c,r)){ d.position.set(c,openRoof(c,r)?ROOF_H+.05:.03,r); d.updateMatrix(); pads.setMatrixAt(n++,d.matrix); } pads.count=n; pads.instanceMatrix.needsUpdate=true; }
function shoot(){ const n=FX.u.uN.value; FX.u.uN.value=0; shootAll(); FX.u.uN.value=n; }
function shootAll(){ // card portraits, drawn once with the same models
  INK.px.value=1.7*2*Math.tan(14*Math.PI/180)/192; const s=new THREE.Scene(), c=new THREE.PerspectiveCamera(28,1,.1,20); s.environment=scene.environment; s.add(new THREE.HemisphereLight('#eef4ff','#a89a80',1.5)); const l=new THREE.DirectionalLight('#ffe8c8',2.7); l.position.set(3,4,3); s.add(l); const b=new THREE.DirectionalLight('#bcd4ff',.5); b.position.set(-3,2,-2); s.add(b); ren.setPixelRatio(1); ren.setSize(192,192,false);
  const snap=(k,g,y,z,a=.45)=>{ s.add(g); c.position.set(z*a,y+z*.34,z); c.lookAt(0,y,0); ren.render(s,c); icons[k]=ren.domElement.toDataURL(); s.remove(g); };
  KEYS.forEach(k=>{ const g=mk(k),t=mkTop(k); if(k==='laser'||k==='web'||k==='hunter') t.rotation.y=.75; g.add(t); snap(k,g,k==='hammer'?.8:k==='laser'?1.08:k==='hunter'?.62:.55,k==='laser'?4.9:k==='hammer'?3.3:2.75,k==='hammer'?.12:.45); });
  KEYS.forEach(k=>['a'].forEach(p=>[1,2,3].forEach(lv=>{ const g=mk(k),t=mkTop(k); if(k!=='hammer'&&k!=='shield') t.rotation.y=.75; g.add(t);  dress(k,lv,p,g,t); snap(k+p+lv,g,k==='hammer'?.82:k==='laser'?1.12:k==='hunter'?.62:.55,k==='laser'?5.2:k==='hammer'?3.9:3.2,k==='hammer'?.12:.45); t.free?.(); })));
  KEYS.forEach(k=>['pen3','pen5'].forEach((n,i)=>{ const g=mk(k),t=mkTop(k); if(k!=='hammer'&&k!=='shield') t.rotation.y=.75; g.add(t); g.add(mk('pen3')); if(i) g.add(mk(n)); snap(k+(i+1),g,k==='hammer'?.8:k==='laser'?1.08:k==='hunter'?.62:.55,k==='laser'?4.9:k==='hammer'?3.4:2.9,k==='hammer'?.12:.45); t.free?.(); }));
  { const g=mk('hero'); poseAlly(g,.6,0,{hero:1,cheer:.5,t:1}); g.rotation.y=.35; snap('hero',g,.78,2.1,.1); g.free(); const mount=(n,y,z,k)=>{ const w=new THREE.Group(); w.position.set(0,y,z); w.scale.setScalar(k); for(const p of ['gunBase','gun1','gun3','gun5'].slice(0,n+2)) w.add(mk(p)); return w; };
    [0,1,2].forEach(n=>{ const h=new THREE.Group(); ['home','homeRoof','radar',...['home3','home5'].slice(0,n)].forEach(p=>{ const o=mk(p); if(p==='radar') o.position.set(.32,1.68,-.36); h.add(o); }); h.add(mount(0,1.02,.42,1.25)); snap('home'+(n||''),h,.95,6.2,.55); const w=mount(n,0,0,1); snap('gun'+(n||''),w,.3,1.9,.75); }); }
  Object.keys(FOES).forEach(k=>{ const g=mk(k),o=LOOK[k]; o.go==='walk'?poseMarch(g,1,.8,{stride:o.st/o.k,...o.m}):poseFly(g,1.2); snap(k,g,o.h*.8,k==='fly'||FOES[k].boss?2.9:2.5,.75); g.free(); });
}
let qual=0, slowN=0; // lowers resolution, then shadow size, if the device cannot keep up
function size(){ W=innerWidth; H=innerHeight; const r=Math.min(devicePixelRatio||1,2), pr=Math.min(r,[2,1.4,1,.8][qual]); ren.setPixelRatio(pr); ren.setSize(W,H,false); sizePost(Math.round(W*pr),Math.round(H*pr)); pts.material.uniforms.uH.value=H*pr/2/Math.tan(cam.fov*Math.PI/360); ov.width=W*r; ov.height=H*r; cx.setTransform(r,0,0,r,0,0); portrait=W<H*.95; fit(); }
// Fit the island between the top bar and the bottom panel, whatever the screen shape.
// U: the player's own view on top of the fitted one (turn, tilt, zoom, pan). aimV: where the buttons are easing it to.
const HOME={yaw:0,el:0,z:1,x:0,z0:0}, U={...HOME}, aimV={...HOME}; let base={yaw:0,el:1,dist:20,p:null};
const custom=()=>Math.abs(U.yaw)>.01||Math.abs(U.el)>.01||Math.abs(U.z-1)>.01||Math.hypot(U.x,U.z0)>.05;
function limit(o){ o.el=clamp(o.el,.6-base.el,1.5-base.el); o.z=clamp(o.z,.7,3.4); o.x=clamp(o.x,-CX,CX); o.z0=clamp(o.z0,-CZ,CZ); }
function applyCam(){ limit(U); const yaw=base.yaw+U.yaw, el=base.el+U.el, dist=base.dist/U.z, x=CX+U.x, z=CZ+U.z0; cam.position.set(x+Math.sin(yaw)*Math.cos(el)*dist,Math.sin(el)*dist,z+Math.cos(yaw)*Math.cos(el)*dist); cam.lookAt(x,0,z); upp=2*dist*Math.tan(cam.fov*Math.PI/360)/H; INK.px.value=1.1*upp/dist; const f=Math.max(dist,base.dist); scene.fog.near=f*1.1; scene.fog.far=f*2.5; view(); cam.updateMatrixWorld(); $('cR').hidden=!custom(); }
function ground(x,y){ ray().setFromCamera(new THREE.Vector2(x/W*2-1,1-y/H*2),cam); const r=ray().ray; if(r.direction.y>-.05) return null; const k=-r.origin.y/r.direction.y; return {x:r.origin.x+r.direction.x*k,z:r.origin.z+r.direction.z*k}; }
function hold(a,x,y){ applyCam(); const p=a&&ground(x,y); if(p){ U.x+=a.x-p.x; U.z0+=a.z-p.z; applyCam(); } Object.assign(aimV,U); } // keep ground point a under the finger
function nudge(k){ if(k==='home'){ U.yaw=Math.atan2(Math.sin(U.yaw),Math.cos(U.yaw)); Object.assign(aimV,HOME); } else if(k==='in') aimV.z*=1.35; else if(k==='out') aimV.z/=1.35; else if(k==='left') aimV.yaw-=Math.PI/6; else if(k==='right') aimV.yaw+=Math.PI/6; else if(k==='low') aimV.el-=.16; else if(k==='high') aimV.el+=.16; limit(aimV); }
function easeCam(dt){ let m=0; const f=calm?1:1-Math.exp(-dt*11); for(const k in U){ const v=aimV[k]-U[k]; if(v){ m=1; U[k]=Math.abs(v)<.0015?aimV[k]:U[k]+v*f; } } if(m) applyCam(); }
let shown=null; function reveal(){ if(sel===shown) return; shown=sel; if(!sel||!custom()) return; const p=V(sel.x,.4,sel.z).project(cam), X=(p.x+1)/2*W, Y=(1-p.y)/2*H, top=$('bot').getBoundingClientRect().top; if(X>50&&X<W-50&&Y>90&&Y<top-20) return; const q=ground(W/2,(62+Math.max(top,160))/2); if(q){ aimV.x=U.x+sel.x-q.x; aimV.z0=U.z0+sel.z-q.z; limit(aimV); } }
const TOPH=80; let fitted=''; function fit(){
  const bot=mode==='play'?Math.max(150,H-$('bot').getBoundingClientRect().top):W<H?230:150, room=H<480?H-140:Math.max(170,H-TOPH-(S.run||mode!=='play'?Math.max(bot,Math.min(230,H*.4)):Math.min(bot,H*.42))), key=[W,H,portrait].join(); if(key===fitted&&(custom()||Math.abs(room-viewH)<70)) return; if(fitted&&portrait!==base.p) Object.assign(U,HOME),Object.assign(aimV,HOME); fitted=key; viewH=room;
  const el=portrait?1.02:.86, yaw=portrait?Math.PI/2:.12; cam.clearViewOffset(); cam.aspect=W/H; cam.updateProjectionMatrix(); let dist=20,b;
  for(let i=0;i<10;i++){ cam.position.set(CX+Math.sin(yaw)*Math.cos(el)*dist,Math.sin(el)*dist,CZ+Math.cos(yaw)*Math.cos(el)*dist); cam.lookAt(CX,0,CZ); cam.updateMatrixWorld(); b=[1e9,1e9,-1e9,-1e9]; for(const [x,z] of [[-.6,-.5],[-.6,ROWS-.5],[COLS-.45,-.5],[COLS-.45,ROWS-.5],[END[0]+2.6,END[1]-1.4],[END[0]+2.6,END[1]+1.4]]) for(const y of [0,.5]){ const p=V(x,y,z).project(cam),X=(p.x+1)/2*W,Y=(1-p.y)/2*H; b=[Math.min(b[0],X),Math.min(b[1],Y),Math.max(b[2],X),Math.max(b[3],Y)]; } dist*=Math.max((b[2]-b[0])/(W-2),(b[3]-b[1])/room); }
  off=[(b[0]+b[2])/2-W/2,(b[1]+b[3])/2-((H<480?62:TOPH)+room/2)]; base={yaw,el,dist,p:portrait}; applyCam();
}
function view(){ const k=calm?0:shake*14; cam.setViewOffset(W,H,off[0]+rnd(k,-k),off[1]+rnd(k,-k),W,H); }
const ray=()=>ray.r||(ray.r=new THREE.Raycaster());
function hit(ev){ ray().setFromCamera(new THREE.Vector2(ev.clientX/W*2-1,1-ev.clientY/H*2),cam); const r=ray().ray; let t=null; if(!pick&&!moving){ let m=1e9; for(const o of towers) for(const y of [.35,.85]){ const p=V(o.x,y+o.h,o.z); if(r.distanceToPoint(p)<.42){ const d=r.origin.distanceTo(p); if(d<m){ m=d; t=o; } } } } const k=-r.origin.y/r.direction.y; const he=!pick&&!moving&&hero&&!hero.dead&&r.distanceToPoint(V(hero.x,.42,hero.z))<.36; const base=!pick&&!moving&&!t&&!he&&r.distanceToPoint(V(END[0]+1.7,.65,END[1]))<.95; let c=Math.round(r.origin.x+r.direction.x*k), w=Math.round(r.origin.z+r.direction.z*k); if(!he&&!base){ let m=1e9; for(const [a,b] of ROOFS){ const free=roofAt(a,b)&&!towers.some(o=>o.x===a&&o.z===b), q=r.intersectBox(new THREE.Box3(V(a-.47,0,b-.47),V(a+.47,free?ROOF_H+.12:.6,b+.47)),V(0,0,0)); if(q){ const d=r.origin.distanceTo(q); if(d<m){ m=d; c=a; w=b; } } } } return {t,he,base,x:r.origin.x+r.direction.x*k,z:r.origin.z+r.direction.z*k,c,r:w}; }
function pickHero(){ if(!hero||hero.dead||mode!=='play') return; roofSel=null; heroSel=!heroSel; if(heroSel){ pick=sel=cell=moving=null; baseSel=false; } ui(); }
function tap(h){ if(mode!=='play') return; const wasBase=baseSel; baseSel=false; if(h.he) return pickHero(); roofSel=null; if(!h.t&&isRoof(h.c,h.r)&&!openRoof(h.c,h.r)){ const q=roofAt(h.c,h.r); if(!q||heroSel) return say(h.c,ROOF_H+.4,h.r,q?'הגיבור נלחם על הקרקע':'הגג הזה הרוס בקרב הזה','#ffd0a0'),ui(); roofSel=q; sel=cell=null; return ui(); } if(heroSel&&isRoof(h.c,h.r)) return say(h.c,ROOF_H+.4,h.r,'הגיבור נלחם על הקרקע','#ffd0a0'); if(heroSel) return sendHero(h.x??h.c,h.z??h.r); if(h.base){ baseSel=!wasBase; sel=cell=null; return ui(); } if(moving){ const t=moving; if(canBuild(h.c,h.r)) return relocate(t,h.c,h.r); if((h.c===t.x&&h.r===t.z)||h.c<0||h.r<0||h.c>=COLS||h.r>=ROWS){ moving=null; sel=t; return ui(); } return say(h.c,.5,h.r,'אי אפשר להעביר לכאן','#ff9aa6'); } if(pick) return canBuild(h.c,h.r)||(h.c>=0&&h.c<COLS&&h.r>=0&&h.r<ROWS)?buy(pick,h.c,h.r):(pick=null,ui()); const t=h.t||towers.find(t=>t.x===h.c&&t.z===h.r); if(t){ sel=t===sel?null:t; cell=null; } else { sel=null; cell=canBuild(h.c,h.r)&&!(cell&&cell[0]===h.c&&cell[1]===h.r)?[h.c,h.r]:null; } ui(); }

/* ---------- drawing ---------- */
function poseFoe(e,d,T){
  const g=e.g, o=LOOK[e.k], still=e.stun>0||e.blk||e.dead; e.go+=((still?0:1)-e.go)*Math.min(1,d*9); const ph=o.st?e.s/(o.st*e.vis/o.k)*6.2832+e.ph:0, dd=e.dead?clamp((1.5-e.dead)/.5,0,1):0, f=e.flee?0:dd*dd*(3-2*dd), hit=e.blk&&!e.dead?clamp(1-e.atk/.5,0,1):0, tm=time+e.ph;
  if(o.go==='walk') poseMarch(g,ph,e.go,{stride:o.st/o.k,...o.m,hit,fall:f,t:tm}); else poseFly(g,tm*11,{t:tm,fall:f});
  if(e.cast>0&&!e.dead){ const B=g.B, c=1-e.cast, up=c<.6?Math.sin(c/.6*Math.PI/2):Math.max(0,1-(c-.6)/.1), dn=c>.6?Math.sin(clamp((c-.6)/.4,0,1)*Math.PI):0;
    if(e.k==='king'){ for(const n of ['L','R']){ B['arm'+n].rotation.x+=-2.5*up-.9*dn; B['fore'+n].rotation.x+=-.5*up; } B.spine.rotation.x+=-.28*up+.6*dn; B.head.rotation.x+=-.2*up; } else if(e.k==='loco'){ for(const n of ['L','R']) B['arm'+n].rotation.x+=.7*up; B.spine.rotation.x+=.4*up; B.head.rotation.x-=.3*up; }
    else for(const [n,q] of [['L',-1],['R',1]]){ B['arm'+n].rotation.z+=q*(e.k==='core'?1.5:1.1)*(up+dn*.6); B['fore'+n].rotation.x-=.5*up; B.spine.rotation.x-=.1*up; } }
  if(e.dash>0&&!e.dead) g.B.spine.rotation.x+=.35;
  if(e.boss&&!e.dead){ const st=Math.floor(ph/Math.PI); if(e.st!==st&&e.st!=null&&e.go>.5){ snd('step',e.x/CX-1); shake=Math.max(shake,.1); smoke(e.x,.05,e.z,3,.3,'#5a544c',.35,.6); } e.st=st; }
  if(e.hitT>0&&!e.dead){ const k=e.hitT/.16; g.B[o.go==='walk'?'spine':'root'].rotation.x-=.22*k; g.B.head.rotation.x-=.35*k; if(e.k==='tank'){ g.B.armL.rotation.x+=.3*k; g.B.foreL.rotation.x-=.35*k; } } if((e.strk>0||(e.stun>0&&e.slowT<=0))&&(!e.dead||e.dead>1)){ jit(g,e.boss?.06:.16); g.B.jaw.rotation.x+=.3; }
  let y=e.fly?.42+Math.sin(tm*2.3)*.06:0, rx=0, rz=0; if(e.dead){ const sink=clamp((.6-e.dead)/.6,0,1); if(e.fly){ y=Math.max(-.3*e.vis,y*(1-dd*dd*1.9)); rz=e.side*f*2.2; } else if(o.go==='walk'){ rx=(e.side)*f*1.3; y=f*.09; } else { rz=e.side*f*1.35; y=f*.1; } y-=sink*.45; if(e.flee){ rx=rz=0; y=-e.vis*1.3*clamp((1.5-e.dead)/1.3,0,1)**2; } }
  const mw=e.maul>0?Math.sin(Math.min(1,(1-(e.maul=Math.max(0,e.maul-d*2.6)))*1.6+.12)*Math.PI)*(e.boss?.35:1):0; let fx=0,fy=0,fz=0,fr=0; if(e.fling){ const F=e.fling; F.q+=d/.62; if(F.q>=1) e.fling=null; else { const u=F.k*Math.sin(Math.PI*Math.sqrt(F.q)); fx=F.x*u*.5; fz=F.z*u*.5; fy=F.k*2.2*F.q*Math.max(0,.72-F.q); fr=-u*.55; } } g.position.set(e.x+(e.ox||0)+fx,y-.05*mw+fy,e.z+(e.oz||0)+fz); g.rotation.set(rx-.3*mw+fr,e.a,rz+.12*mw*Math.sin(tm*31)); const z=(e.strk=Math.max(0,(e.strk||0)-d))*7, h=e.hitT>0?e.hitT*4:0, w=e.slowT>0?.06:0; g.tint.set(z*.05+h*.4+w+(e.mark>0?.2:0)+(e.rage?(e.k==='king'?.2:.07):0),z*.2+h*.1+w+(e.mark>0?.12:0),z*.65+h*.05+w); if(e.dead) g.tint.multiplyScalar(e.dead>1.1?1:0);
  const caught=e.slowT>0&&e.immune!=='web'&&!e.dead; if(caught&&!e.wrap){ const o=LOOK[e.k]; e.wrap=new THREE.Group(); const a=mk('wrap'); a.position.y=o.h*.8-.42; if(e.k==='tank'||e.boss) a.scale.set(1.35,1.1,1.2); e.wrap.add(a); if(!e.fly) e.wrap.add(mk('splat')); g.add(e.wrap); } if(e.wrap) e.wrap.visible=caught;
  { let s=spring(e,d); e.age=(e.age||0)+d; const born=e.age<.4?1-Math.pow(1-e.age/.4,3)*Math.cos(e.age*16):1, gait=0; let w=e.vis*born; if(e.dead){ const q=1.5-e.dead; if(e.dead>.1&&!e.boss) w*=q<.24?1+.28*Math.sin(q/.24*1.9):Math.max(0,1.26-(q-.24)*7); s+=q<.24?-.1*Math.sin(q*13):0; } if(hit>0){ const u=Math.sin(hit*Math.PI)*.13*e.size; g.position.x+=Math.sin(e.a)*u; g.position.z+=Math.cos(e.a)*u; s+=hit<.4?.1*hit/.4:-.1*(1-hit)/.6; } g.scale.set(w*(1+s*.55-gait*.5),w*(1-s+gait),w*(1+s*.55-gait*.5)); }
  if(e.fly&&!e.dead&&d>0&&Math.random()<d*22) for(const q of FOE4.m.fly.jet){ const w=g.B.sled.localToWorld(V(...q)); part({x:w.x,y:w.y,z:w.z,vx:-Math.sin(e.a)*.35,vy:-.6,vz:-Math.cos(e.a)*.35,t:.26,c:rgb('#b9ff4d',2),s0:.17,s1:.03}); }
  if(e.ward>0||e.wardM) drawWard(e,d); if(e.fog>0&&!e.dead) for(let i=0;i<3;i++) if(Math.random()<d*24){ const a=rnd(6.28), q=Math.sqrt(Math.random())*POWER.sight; part({x:e.x+Math.cos(a)*q,y:rnd(.9,.1),z:e.z+Math.sin(a)*q,vx:rnd(.2,-.2),vy:.08,vz:rnd(.2,-.2),t:rnd(1.5,.9),c:rgb(i?'#9fc4c6':'#6f9ea6',1),add:0,a:.42,s0:.45,s1:1.05}); } if(e.dash>0&&!e.dead&&Math.random()<d*40){ smoke(e.x,.1,e.z,1,.4,'#8f877d',.5,1); flame(e.x+rnd(.3,-.3),.2,e.z+rnd(.3,-.3),.8); }
  if(e.rage&&!e.dead&&Math.random()<d*14) flame(e.x+rnd(.3,-.3),rnd(1.3,.4),e.z+rnd(.3,-.3),.6);
}
// the commander's shell of light: it thins as it takes damage
function drawWard(e,d){ let m=e.wardM; if(!m){ m=e.wardM=new THREE.Mesh(drawWard.g||(drawWard.g=new THREE.IcosahedronGeometry(1,2)),new THREE.MeshBasicMaterial({color:'#b98aff',transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending})); m.add(new THREE.Mesh(m.geometry,new THREE.MeshBasicMaterial({color:'#e2c8ff',wireframe:true,transparent:true,opacity:0,depthWrite:false}))); m.position.y=LOOK[e.k].h*.98; e.g.add(m); } const on=e.ward>0?.5+.5*e.ward/e.ward0:0; m.visible=on>0; m.scale.set(.52,.72,.52).multiplyScalar(1+.03*Math.sin(time*5)+(e.hitT>0?.05:0)); m.rotation.y=time*.5; m.material.opacity=.26*on; m.children[0].material.opacity=.3*on; }
const rp=(e,k=.26)=>{ const b=body(e); return b.add(V(rnd(k,-k)*e.size,rnd(k,-k)*1.2*e.size,rnd(k,-k)*e.size)); };
// The hammer always shows its profile to the camera, so it reads as a hammer from any angle.
function holdHammer(p,T,y,k,slam=0){ const q=cam.quaternion, up=slam>.55?(1-slam)/.45:slam/.55; p.position.y=y+Math.sin(T*1.5)*.025+up*.2; p.quaternion.identity().slerp(q,portrait?.8:.85); p.rotateY(Math.sin(T*.8+k)*.28); p.rotateZ(Math.sin(T*1.1+k)*.02-up*.5+(slam>.5&&slam<.72?.55:0)); }
let storm=1, slamT=-9; // how many hammers are firing: they share one storm instead of stacking light
function drawHammer(t,d,T){
  const p=t.top, L=t.on?.filter(e=>!e.dead)||[], hot=L.length>0&&t.busy<=0, big=t.over>0, was=t.slam||0; t.slam=Math.max(0,was-d*2.2); hamMove(t,d,T,hot); if(paused||t.busy>0) return;
  p.updateWorldMatrix(true,false); const head=(s=0)=>p.localToWorld(V(s*.3,.27,0));
  const cr=Math.max(1,storm), z=cr**-.22; const at=p.lv===2?.84:p.lv===3?.8:.6; if(was>at&&t.slam<=at&&hot&&T-slamT>.34*Math.min(3,cr-1)){ slamT=T; if(p.lv>1) hamBoom(t,z*z); else { const h=head(); thunderbolt(V(h.x+rnd(1,-1),h.y+5.5,h.z+rnd(1,-1)),h,1.35*z); impact(h.x,h.y,h.z,.42*z*z); ring(t.x,t.z,t.R,'#8fc8ff'); } }
  t.arcT-=d; if(t.arcT>0) return;
  if(!hot){ t.arcT=rnd(1.6,.7); arc(head(-1),V(t.x+rnd(.3,-.3),.42+t.h,t.z+rnd(.3,-.3)),{w:.008,px:1.6,l:.12,forks:0,k:.8}); return; }
  t.arcT=rnd(1.25,.75)*Math.max(.11,.24/Math.sqrt(L.length))*(big?.6:1)*cr**.75; t.turn=(t.turn??towers.indexOf(t)*2)+1; const e=L[t.turn%L.length], b=body(e); e.strk=.13; snd('crack',e.x/CX-1,big?.8:.5);
  if(t.turn%3) { thunderbolt(V(b.x+rnd(1.2,-1.2),b.y+5.5,b.z+rnd(1.2,-1.2)),b,(big?1.35:1)*z); impact(b.x,b.y-.1,b.z,(big?.9:.6)*z*z); } else { thunderbolt(head(Math.sign(rnd(1,-1))),b,(big?1.2:.85)*z,.16); impact(b.x,b.y,b.z,.5*z*z); }
  (t.link||[]).forEach(([a,c])=>{ if(!c.dead&&Math.random()<.4){ const q=body(c); thunderbolt(body(a),q,.65,.18); c.strk=.12; impact(q.x,q.y,q.z,.35); } });
}
function lean(p,a){ const u=V(0,1,0).applyQuaternion(cam.quaternion).lerp(V(0,1,0),1-a).normalize(); p.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),u)); }
const DOWN=()=>DOWN.v||(DOWN.v=V(0,-1,0));
function drawBot(t,d,T,k,da){ const p=t.top, bot=p.bot, J=bot.J, off=t.busy>0; t.yaw=(t.yaw??t.ty); { let a=t.ty-t.yaw; a=Math.atan2(Math.sin(a),Math.cos(a)); t.yaw+=a*Math.min(1,d*9); } t.kick=(t.kick||[0,0]).map(a=>Math.max(0,a-d*3.2)); t.rk=t.rk||[0,0]; t.dir=t.dir||[V(-.3,-.2,1),V(.3,-.2,1)];
  const kk=Math.max(...t.kick)**2; p.position.set(-Math.sin(t.yaw)*kk*.05,off?t.y0-.06:t.y0+Math.sin(T*1.7+t.x)*.03,-Math.cos(t.yaw)*kk*.05); p.rotation.set(.03,t.yaw,Math.sin(T*1.1+t.z)*.03,'YXZ'); lean(p,portrait?.5:.35); p.scale.setScalar(BOT*(1-.045*t.lv)); p.updateWorldMatrix(true,false);
  const aim={}; [0,1].forEach(h=>{ const s=h?1:-1, e=t.tgs?.[h], want=!off&&t.arms[h]&&e?(t.raise||0):0; t.rk[h]+=clamp(want-t.rk[h],-d*3.4,d*6); if(want>0) t.dir[h].lerp(p.worldToLocal(body(e)).sub(V(s*.206,1.11,0)).normalize(),Math.min(1,d*16)).normalize(); aim[h?'R':'L']={k:t.rk[h],kick:t.kick[h],to:t.dir[h]}; });
  poseRobot(bot,T+t.x*3,aim); bot.updateMatrixWorld(true);
  const tip=['L','R'].map(s=>J['_palm'+s].getWorldPosition(V(0,0,0))); if(!paused) [0,1].forEach(h=>{ if(t.rk[h]>.45&&t.kick[h]<.05&&Math.random()<d*50){ const w=tip[h]; part({x:w.x+rnd(.1,-.1),y:w.y+rnd(.1,-.1),z:w.z+rnd(.1,-.1),t:.12,c:rgb('#9fe8ff',3),s0:.08+.1*t.rk[h],s1:.05}); } });
  for(const s of t.fx) (s.hand===2?[0,1]:[s.hand]).forEach(h=>shotFx(t,tip[h],s)); t.fx.length=0;
  if(!off&&!paused&&Math.random()<d*45) for(const s of ['L','R']){ const w=J['_jet'+s].getWorldPosition(V(0,0,0)); part({x:w.x,y:w.y,z:w.z,vx:rnd(.1,-.1),vy:rnd(-1,-.6),vz:rnd(.1,-.1),t:rnd(.2,.1),c:rgb('#8fdcff',2.4),s0:.11,s1:.03}); }
}
// the fortress shakes when hit, cracks below two thirds, loses its roofs and burns below one third
const life=()=>S.lives/(S.max||START_LIVES);
// houses that can carry a tower
let roofSel=null, roofG=[]; const roofPrice=()=>ROOF_COST[Math.min(ROOF_COST.length-1,S.roofs.filter(q=>q.open).length)];
function syncRoofs(){ for(const o of roofG){ const q=roofAt(o.c,o.r); o.ok.visible=!!q?.open; o.lock.visible=!!q&&!q.open; o.bad.visible=!q; } }
function unlockRoof(){ const q=roofSel, p=roofPrice(); if(!q||q.open||mode!=='play') return; if(S.gold<p) return say(q.c,ROOF_H+.5,q.r,'חסר זהב','#ff9aa6'); S.gold-=p; q.open=true; roofSel=null; syncRoofs(); if(!pick&&!moving) cell=[q.c,q.r]; burst(q.c,ROOF_H+.2,q.r,'#ffd84a',26,3); smoke(q.c,ROOF_H,q.r,8,.4,'#d9d5ca',.5,.9); flash(q.c,ROOF_H+1,q.r,'#ffd84a',10); snd('build',q.c/CX-1); snd('up'); ui(); save(); }
function drawKeep(d,T){ const f=mode==='menu'?1:life(), s=spring(keep,d), l=vil?.home||1, w=gunLv(), ok=f>.34; keep.scale.set(1.12*(1+s*.35),1.12*(1-s),1.12*(1+s*.35)); keep.homeRoof.visible=keep.radar.visible=ok; keep.homeRuin.visible=!ok; keep.homeCrack.visible=f<=.67; keep.home3.visible=l>2; keep.home5.visible=l>4&&ok; keep.radar.rotation.y=T*.9; keep.top.gun3.visible=w>2; keep.top.gun5.visible=w>4;
  gun.kick=Math.max(0,gun.kick-d*9); const idle=!S.run||mode!=='play'?Math.sin(T*.5)*.5:0; keep.top.rotation.y=gun.yaw+R+idle; keep.top.position.set(0,1.02,.42).addScaledVector(V(Math.sin(keep.top.rotation.y),0,Math.cos(keep.top.rotation.y)),-.06*gun.kick);
  if(!paused&&f<=.67&&Math.random()<d*(f<=.34?9:3)) smoke(keep.position.x+rnd(.9,-.9),rnd(1.7,1),keep.position.z+rnd(1.1,-1.1),1,.6,f<=.34?'#77706e':'#b9b0a8',.4,.35); if(!paused&&f<=.34&&Math.random()<d*26) { const k=Math.random()<.5; flame(keep.position.x+(k?.28:-.4),k?1.75:1.25,keep.position.z+(k?.4:-.9),1); }; }
function draw(dt){
  const T=performance.now()/1000, q=D(), d=dt*(paused?0:speed);
  drawKeep(d,T); arenaTick(T); vortex.material.uniforms.t.value=T; if(!calm){ fires.forEach((f,i)=>f.material.opacity=.26+.1*Math.sin(T*7+i*2)+.1*Math.sin(T*17+i)); const a=emb.geometry.attributes.position; for(let i=0;i<a.count;i++){ let y=a.getY(i)+dt*(.08+i%5*.04); if(y>4) y=.2; a.setY(i,y); a.setX(i,a.getX(i)+Math.sin(T+i)*dt*.25); } a.needsUpdate=true; }
  if(!paused&&Math.random()<dt*22) flame(DECOR.rock[0][0]+rnd(.08,-.08),.46,DECOR.rock[0][1]+rnd(.08,-.08),.75); if(!paused&&Math.random()<dt*4) smoke(DECOR.rock[0][0],.7,DECOR.rock[0][1],1,.5,'#141214',.5,.35);
  { const cxz=[cam.position.x-CX,cam.position.z-CZ]; blocks.forEach((g,k)=>{ const v=k<2?cxz[0]*(k?1:-1)/9.5:cxz[1]*(k>2?1:-1)/7, on=v>.62?0:1; g.k+=(on-g.k)*(calm||g.k0==null?1:Math.min(1,dt*7)); g.k0=1; g.visible=g.k>.02; g.scale.y=Math.max(.02,g.k); }); if(!calm) for(const [x,y,z,k] of ruins) if(blocks[k].k>.9&&Math.random()<dt*2.2) part({x:x+rnd(.4,-.4),y,z:z+rnd(.4,-.4),vx:.35,vy:rnd(.9,.55),vz:rnd(.1,-.1),t:rnd(3.6,2.4),c:rgb(Math.random()<.5?'#5a5560':'#77717c',1),add:0,a:.55,s0:.45,s1:1.5}); }
  spreadFoes(d); for(const e of foes) poseFoe(e,d,T);
  let active=0; storm=towers.reduce((n,t)=>n+(t.k==='hammer'&&t.busy<=0&&t.on?.some(e=>!e.dead)?1:0),0); for(const t of towers){ t.anim=Math.max(0,t.anim-d*2.6); const p=t.top, k=size0(t); t.pop=Math.max(0,(t.pop||0)-d*2.2); const pk=k*(1+.22*Math.sin(t.pop*Math.PI)); { if(t.born<1){ const was=t.born; t.born=Math.min(1,t.born+Math.max(d,dt*.5)*3.4); t.g.position.y=t.h+(1-t.born**2)*1.5; if(t.born>=1&&was<1){ t.sv=9; shake=Math.max(shake,.12); smoke(t.x,.08+t.h,t.z,9,.4,'#8a8494',.6,1.5); } } else t.g.position.y=t.h;
      const air=t.leap||t.disc, cd=t.k==='hammer'||t.k==='hunter'||t.k==='web'||t.k==='laser'?9:t.cdT, /* living figures wind up with their own body, the building never squashes */ ready=!air&&t.busy<=0&&cd<.2&&near(t,t.R).length>0; if(cd>(t.cd0??cd)+.3) t.sv=(t.sv||0)-(t.k==='laser'?1.8:3.4); t.cd0=cd; if((t.slam||0)>.62&&(t.sl0||0)<=.62) t.sv=(t.sv||0)+2.4; t.sl0=t.slam||0;
      let s=spring(t,d,ready?.11:0); if(air) s=0; t.g.scale.set(pk*(1+s*.5),pk*(1-s),pk*(1+s*.5)); } for(const o of t.extra) if(o.orbit){ o.rotation.y=T*1.7; o.position.y=(o.orbit===1?1.05:o.orbit)+Math.sin(T*2)*.05; } if(t.numb>0&&!paused&&Math.random()<d*26){ const a=time*7+Math.random()*6.28; part({x:t.x+Math.cos(a)*.34,y:t.h+rnd(1.25,.9),z:t.z+Math.sin(a)*.34,vy:.2,t:.35,c:rgb('#ffd27a',1),star:1,s0:.16,s1:.05}); } if(t.busy>0&&Math.random()<d*20) burst(t.x+rnd(.3,-.3),rnd(.7,.2),t.z+rnd(.3,-.3),'#ffb050',2,1.2);
    let da=t.ty-p.rotation.y; da=Math.atan2(Math.sin(da),Math.cos(da));
    if(t.k==='hammer'){ drawHammer(t,d,T); if(t.on?.length&&t.busy<=0) active+=t.on.length+(t.over>0?6:0); }
    else if(t.k==='laser') drawBot(t,d,T,k,da);
    else if(t.k==='web') spiDraw(t,p,d,k,T);
    else if(t.k==='shield'){ t.beam=t.g.beam; shieldMove(t,p,k,d,T); }
    else catDraw(t,p,d,k,T);
    t.orb.visible=t.abT<=0&&t.busy<=0; }
  hum(active&&!paused&&mode==='play'?Math.min(.26,.12+.02*active):0);
  heroM.visible=false; drawHero(d,T); if(time<rally&&!paused&&mode==='play') towers.forEach(t=>{ if(Math.random()<d*5) part({x:t.x+rnd(.4,-.4),y:.3,z:t.z+rnd(.4,-.4),vy:1.1,t:.7,c:rgb('#ffd84a',1),star:1,s0:.16,s1:.05}); });
  for(const s of sols){ s.lunge=Math.max(0,(s.lunge||0)-d*2.6); s.go+=((s.mv?1:0)-s.go)*Math.min(1,d*10); let da=(s.a||0)-(s.yaw??(s.a||0)); da=Math.atan2(Math.sin(da),Math.cos(da)); s.yaw=(s.yaw??(s.a||0))+da*Math.min(1,d*10); s.g.position.set(s.x,0,s.z); s.g.rotation.set(0,s.yaw,0); const w=s.life?.82:.77; s.g.scale.setScalar(w); poseAlly(s.g,s.ph,s.go,{stride:6.2832/7.2/w,hit:s.lunge>0?1-s.lunge:0,flin:flinch(s,d),t:T+s.lane*9}); }
  drawSilk(d,T);
  stepFx(d); stepBits(d,q); stepBeams(d,q);
  drawZones(d); for(const m of rings) if(m.visible){ m.t+=d*2.6; if(m.t>=1) m.visible=false; else { m.scale.setScalar(m.r*(.15+.85*Math.sqrt(m.t))); m.material.opacity=(1-m.t)*.8; } }
  const pk=pick||moving?.k, spot=pk?(hover&&canBuild(hover.c,hover.r)?hover:null):null, own=sel||moving||(baseSel?{x:NEST.x,z:NEST.z,R:GUN.range(gunLv())}:null); KEYS.forEach(k=>ghosts[k].visible=false); if(spot){ ghosts[pk].visible=true; ghosts[pk].scale.setScalar(TOWER_SIZE); ghosts[pk].position.set(spot.c,.02+(isRoof(spot.c,spot.r)?ROOF_H:0),spot.r); if(pk==='hammer') holdHammer(ghosts[pk].tp,T,TOPY.hammer,0); }
  rangeM.visible=!!(spot||own); if(rangeM.visible){ const r=spot?(moving?moving.R-(moving.hi?ROOF_REACH:0):TOWERS[pk].range*boost(pk,.03))+(isRoof(spot.c,spot.r)?ROOF_REACH:0):own.R; rangeM.position.set(spot?spot.c:own.x,.05,spot?spot.r:own.z); rangeM.scale.set(r,1,r); }
  const cu=cell||(document.activeElement===$('gl')&&kb?[cur.c,cur.r]:null); cellM.visible=!!cu; if(cu) cellM.position.set(cu[0],isRoof(...cu)?ROOF_H+.06:.06,cu[1]);
  if(atHome()) homeCam(T); else { easeCam(dt); if(shake>0){ shake=Math.max(0,shake-dt*1.6); view(); } }
  airStep(T); lensOn(dt,()=>{ film(); over(d); });
}
function over(d){
  cx.clearRect(0,0,W,H); const P=(x,y,z)=>{ const p=V(x,y,z).project(cam); return [(p.x+1)/2*W,(1-p.y)/2*H]; }, u=.88/upp;
  const bar=(x,y,z,w,f,c)=>{ const [X,Y]=P(x,y,z),h=3; cx.fillStyle='#18202e'; cx.fillRect(X-w/2-1,Y-1,w+2,h+2); cx.fillStyle=c; cx.fillRect(X-w/2,Y,w*clamp(f,0,1),h); };
  for(const e of foes) if(!e.dead){ if(e.hp<e.max||e.boss) bar(e.x+(e.ox||0),(LOOK[e.k].h+(e.fly?.55:.3))*LOOK[e.k].k,e.z+(e.oz||0),u*(e.boss?1.1:.55),e.hp/e.max,e.slowT>0?'#8fe9ff':e.boss?'#ff5a6e':'#d9483a'); if(e.ward>0) bar(e.x+(e.ox||0),(LOOK[e.k].h+.38)*LOOK[e.k].k,e.z+(e.oz||0),u*1.1,e.ward/e.ward0,'#b98aff');
  }
  if(mode!=='menu'&&hero&&!hero.dead) bar(hero.x,1.12,hero.z,u*.5,hero.hp/hero.max,'#5fd64a');
  for(const s of sols) if(s.hp<s.max) bar(s.x,.86,s.z,u*.36,s.hp/s.max,'#6fa3ff');
  if(mode==='play'&&!S.run||pick||moving) for(const q of S.roofs) if(!q.open){ const [X,Y]=P(q.c,ROOF_H+.75,q.r), p=roofPrice(), ok=S.gold>=p; cx.font='900 14px Heebo,Arial'; cx.fillStyle='#18202e'; cx.beginPath(); cx.roundRect(X-27,Y-12,54,23,11); cx.fill(); cx.fillStyle=ok?'#ffc928':'#8a93a5'; cx.beginPath(); cx.arc(X-15,Y,6,0,7); cx.fill(); cx.fillStyle=ok?'#fff':'#aab4c6'; cx.textAlign='left'; cx.direction='ltr'; cx.fillText(p,X-5,Y+5); }
  cx.textAlign='center'; cx.direction='ltr'; cx.lineJoin='round'; for(const f of floats){ f.l-=Math.max(d,paused?.016:0); f.y+=d*.7; const [X,Y]=P(f.x,f.y,f.z); cx.globalAlpha=clamp(f.l*3,0,1); cx.font=`900 ${clamp(u*.3,14,22)*(f.big||1)}px Heebo,Arial`; cx.lineWidth=4; cx.strokeStyle='#18202e'; const X2=clamp(X,60,W-60); cx.strokeText(f.t,X2,Y); cx.fillStyle=f.c; cx.fillText(f.t,X2,Y); } cx.globalAlpha=1; floats=floats.filter(f=>f.l>0);
}
let prev=0,acc=0; function loop(t){ requestAnimationFrame(loop); const raw=(t-prev)/1000||0, dt=Math.min(.1,raw); prev=t; if(raw>.034&&raw<.4) slowN++; else slowN=Math.max(0,slowN-1.5); if(slowN>45&&qual<3&&!document.hidden){ qual++; slowN=-60; if(qual===2){ for(const k in inkMat) inkMat[k].visible=false; sun.shadow.mapSize.set(1024,1024); sun.shadow.map?.dispose(); sun.shadow.map=null; } fitted=''; size(); } if(mode==='play'&&!paused){ acc+=dt*speed; while(acc>=1/60){ step(1/60); acc-=1/60; if(mode!=='play'){ acc=0; break; } } if(sel) info(); heroHud(); progHud(); } draw(dt); }

/* ---------- input ---------- */
const cur={c:4,r:3}; let kb=false, down=null;
function inputs(){
  // one finger: tap or pan. two fingers: pinch, twist, or slide up and down together to tilt. mouse: drag, wheel, right button.
  const g=$('gl'), ptr=new Map(); let multi=false, drag=false, rot=false, grab=null, two=null, last=null;
  const pair=()=>{ const [a,b]=[...ptr.values()]; return {x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,d:Math.max(20,Math.hypot(a[0]-b[0],a[1]-b[1])),a:Math.atan2(b[1]-a[1],b[0]-a[0])}; };
  const start2=()=>{ const p=pair(); two={p,how:'',tw:0,turn:false,z:U.z,yaw:U.yaw,el:U.el,at:ground(p.x,p.y),pa:p.a}; };
  const move2=()=>{ const p=pair(), s=two, dy=p.y-s.p.y; let da=p.a-s.pa; da=Math.atan2(Math.sin(da),Math.cos(da)); s.pa=p.a; s.tw+=da; if(!s.how){ if(Math.abs(p.d-s.p.d)>14||Math.abs(s.tw)>.12||Math.abs(p.x-s.p.x)>22) s.how='zoom'; else if(Math.abs(dy)>16) s.how='tilt'; else return; }
    if(s.how==='tilt'){ U.el=s.el+dy*.006; hold(); return; } if(!s.turn&&Math.abs(s.tw)>.14){ s.turn=true; s.t0=s.tw; } U.z=clamp(s.z*p.d/s.p.d,.7,3.4); if(s.turn) U.yaw=s.yaw+s.tw-s.t0; hold(s.at,p.x,p.y); };
  g.oncontextmenu=e=>e.preventDefault();
  g.onpointerdown=e=>{ kb=false; ptr.set(e.pointerId,[e.clientX,e.clientY]); try{ g.setPointerCapture(e.pointerId); }catch(_){} if(e.pointerType!=='mouse') hover=null; if(ptr.size===1){ multi=drag=false; down=[e.clientX,e.clientY]; last=down; rot=e.pointerType==='mouse'&&(e.button===2||e.shiftKey); grab=ground(e.clientX,e.clientY); } else { multi=true; down=null; hover=null; if(ptr.size===2&&mode==='play') start2(); } };
  g.onpointermove=e=>{ if(!ptr.has(e.pointerId)){ if(e.pointerType==='mouse') hover=hit(e); return; } const x=e.clientX,y=e.clientY; ptr.set(e.pointerId,[x,y]); if(mode!=='play') return; if(multi){ if(ptr.size===2&&two) move2(); return; }
    if(rot){ U.yaw-=(x-last[0])*.007; U.el+=(y-last[1])*.005; last=[x,y]; hold(); return; } if((pick||moving)&&e.pointerType!=='mouse'){ hover=hit(e); return; }
    if(!drag&&down&&Math.hypot(x-down[0],y-down[1])>12) drag=true; if(drag) hold(grab,x,y); };
  g.onpointerleave=e=>{ if(!ptr.has(e.pointerId)) hover=null; };
  const lift=(e,ok)=>{ if(!ptr.delete(e.pointerId)) return; if(ok&&!multi&&!drag&&!rot&&down) tap(hit(e)); if(ptr.size<2) two=null; if(!ptr.size){ down=null; multi=drag=rot=false; } if(e.pointerType!=='mouse') hover=null; };
  g.onpointerup=e=>lift(e,true); g.onpointercancel=e=>lift(e,false);
  g.addEventListener('wheel',e=>{ e.preventDefault(); if(mode!=='play') return; const a=ground(e.clientX,e.clientY); U.z=clamp(U.z*Math.exp(-clamp(e.deltaY*(e.deltaMode?20:1),-120,120)*(e.ctrlKey?.01:.0018)),.7,3.4); hold(a,e.clientX,e.clientY); },{passive:false});
  try{ camOpen=hoverPC&&innerHeight>480&&!localStorage.getItem('island-td-cam'); }catch(e){} $('cT').onclick=()=>{ camOpen=true; try{ localStorage.removeItem('island-td-cam'); }catch(e){} paused=false; ui(); }; $('cR').onclick=()=>nudge('home'); $('cL').onclick=e=>{ const b=e.target.closest('button'); if(b?.dataset.v) nudge(b.dataset.v); };
  addEventListener('keydown',e=>{ if(e.ctrlKey||e.metaKey||e.altKey||mode!=='play') return; const k=e.key, onB=document.activeElement.tagName==='BUTTON'; const v={'+':'in','=':'in','-':'out',q:'left',e:'right',r:'high',f:'low','0':'home'}[k.toLowerCase()]; if(v) nudge(v); else if(k>='1'&&k<='5') choose(KEYS[k-1]); else if(k==='h') pickHero(); else if(k==='g') heroAct(0); else if(k==='j') heroAct(1); else if(k==='v') village(true); else if(k==='Escape'&&paused) $('pC').click(); else if(k==='Escape'){ roofSel=null; if(!hoverPC) camOpen=false; heroSel=baseSel=false; if(moving) sel=moving; else sel=null; pick=cell=moving=null; ui(); } else if(k===' '&&!onB){ e.preventDefault(); S.run||paused?$('bP').click():startWave(); }
    else if(k.startsWith('Arrow')){ const m={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[k], q=((Math.round((base.yaw+U.yaw)/(Math.PI/2))%4)+4)%4; let v=m; for(let i=0;i<q;i++) v=[v[1],-v[0]]; e.preventDefault(); kb=true; $('gl').focus(); cur.c=clamp(cur.c+v[0],0,COLS-1); cur.r=clamp(cur.r+v[1],0,ROWS-1); hover={c:cur.c,r:cur.r}; } else if(k==='Enter'&&!onB&&kb) tap({c:cur.c,r:cur.r}); });
  for(const k of ['touchend','pointerup','click','keydown']) addEventListener(k,wake,true); for(const k of ['focus','pageshow']) addEventListener(k,()=>{ if(ac&&ac.state!=='running') ac.resume().catch(()=>{}); }); addEventListener('resize',size); document.addEventListener('visibilitychange',()=>{ if(!document.hidden&&ac&&ac.state!=='running') ac.resume().catch(()=>{}); if(document.hidden&&mode==='play'&&S.run&&!paused){ paused=true; ui(); } });
}

function start(hot){ Promise.all([artReady,catReady,spiReady,hamReady,shdReady,foeReady]).then(()=>begin(hot)); }
function begin(hot){
  loadVil(); S=fresh();
  try{ if(!window.THREE) throw 0; ov=$('ov'); cx=ov.getContext('2d'); ren=new THREE.WebGLRenderer({canvas:$('gl'),antialias:true,alpha:true}); }catch(e){ $('sP').textContent='המשחק צריך תלת־ממד (WebGL) וחיבור לרשת, ואחד מהם לא זמין בדפדפן הזה. נסו לרענן או לפתוח בדפדפן אחר.'; $('sA').hidden=true; return; }
  ren.shadowMap.enabled=true; ren.shadowMap.type=THREE.PCFSoftShadowMap; ren.toneMapping=THREE.LinearToneMapping; ren.toneMappingExposure=1; initPost(); buildModels(); buildHarbor(); { let i=0; try{ i=hot?.wave?hot.a||0:+localStorage.getItem('island-td-map')||0; }catch(e){} if(ARENAS[i]&&unlocked(i)) setArena(i); } world(); shoot();
  $('tray').innerHTML=KEYS.map(k=>`<button class="card" data-k="${k}" aria-pressed="false" aria-label="${TOWERS[k].name}, ${TOWERS[k].cost} זהב, ${reach(k)}">${WING(k)}<span class="lk">${LOCK}</span><img src="${icons[k]}" alt="">${TOWERS[k].short}<b>${COIN}${TOWERS[k].cost}</b></button>`).join('');
  $('hP').querySelector('img').src=icons.hero; $('sC').hidden=false; inputs(); size(); let d=null; try{ d=JSON.parse(localStorage.getItem(slot())); }catch(e){}
  d=okSave(hot?.wave?hot:null)||okSave(d); saved=d;
  if(d) noteBest(d.wave); homeInputs(); goHome();
  requestAnimationFrame(loop); window.claude?.hot?.snapshot(()=>saved||{});
}
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data);
