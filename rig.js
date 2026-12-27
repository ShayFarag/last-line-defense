const RB_W0=659, RB_W=1541;
// the robot: solid parts shaped and painted from its front, back and side pictures, joined at real joints. y up, faces +z
const RBJ={ root:[0,440], torso:[0,440], neck:[0,440], head:[0,752], armUL:[-118,712], armFL:[-171,582], handL:[-235,498], armUR:[118,712], armFR:[171,582], handR:[235,498], legL:[-62,500], legR:[62,500], shinL:[-66,329], shinR:[66,329], footL:[-68,75], footR:[68,75], wingUR:[128,690], wingUL:[-128,690], wingDR:[118,655], wingDL:[-118,655] };
const PALM={R:[16,-9,14],L:[-16,-9,14]};
function rbTex(src,srgb){ const i=new Image(); const t=new THREE.Texture(i); if(srgb) t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8; i.onload=()=>{ t.needsUpdate=true; }; i.src=src; t.ready=i.decode().catch(()=>{}); return t; }
let rbMat=null;
function rbMats(){ if(!rbMat){ const map=rbTex(RB.map,1), g=rbTex(RB.glow,1); rbMat=new THREE.MeshPhysicalMaterial({map,roughness:.34,metalness:.45,clearcoat:.8,clearcoatRoughness:.14,envMapIntensity:.95,emissive:'#7fe6ff',emissiveMap:g,emissiveIntensity:1.6}); rbMat.ready=Promise.all([map.ready,g.ready]);
  rbMat.onBeforeCompile=s=>{ skinFx(s); s.vertexShader='attribute vec2 uvB,uvS; attribute vec3 wt; varying vec2 vB,vS; varying vec3 vW;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvB=uvB; vS=uvS; vW=wt;');
    const mix=n=>`(texture2D(${n},vMapUv)*W.x+texture2D(${n},vB)*W.y+texture2D(${n},vS)*W.z)`;
    s.fragmentShader='varying vec2 vB,vS; varying vec3 vW;\n'+s.fragmentShader.replace('#include <map_fragment>',`vec3 W=max(vW,0.); W=W*W*W; W/=(W.x+W.y+W.z); diffuseColor*=${mix('map')};`).replace('#include <emissivemap_fragment>',`totalEmissiveRadiance*=${mix('emissiveMap')}.rgb;`); }; } return rbMat; }
const rbGeo={};
function rbPart(n,o,mir){ const key=n+(mir?1:0); if(rbGeo[key]) return rbGeo[key]; const s=RB.parts[n], g=new THREE.BufferGeometry(), p=new Float32Array(s.p); for(let i=0;i<p.length;i+=3){ p[i]=(p[i]-o[0])*(mir?-1:1); p[i+1]-=o[1]; p[i+2]-=o[2]||0; } const ix=s.i.slice(); if(mir) for(let i=0;i<ix.length;i+=3){ const t=ix[i]; ix[i]=ix[i+1]; ix[i+1]=t; }
  const A=(k,a,z)=>g.setAttribute(k,new THREE.BufferAttribute(new Float32Array(a),z)); A('position',p,3); A('uv',s.a,2); A('uvB',s.b,2); A('uvS',s.s,2); A('wt',s.w,3); g.setIndex(ix); g.computeVertexNormals();
  const N=g.attributes.normal, by={}; for(let i=0;i<N.count;i++){ const k=[0,1,2].map(j=>Math.round(p[i*3+j]*4)).join(); (by[k]=by[k]||[]).push(i); } // no visible seam where a tube closes
  if(!/wing|fin|Disc/.test(n)) for(const l of Object.values(by)) if(l.length>1){ const v=new THREE.Vector3(); for(const i of l) v.add(new THREE.Vector3().fromBufferAttribute(N,i)); v.normalize(); for(const i of l) N.setXYZ(i,v.x,v.y,v.z); }
  return rbGeo[key]=g; }
function makeRobot(){ const mat=rbMats(), dark=makeRobot.dark||(makeRobot.dark=new THREE.MeshStandardMaterial({color:'#23232a',roughness:.45,metalness:.6})), J={}, r=new THREE.Group();
  const add=(j,parent,z=0)=>{ const g=J[j]=new THREE.Group(), o=RBJ[j], q=parent?RBJ[parent]:[0,0], pz=parent&&J[parent].z0||0; g.position.set(o[0]-q[0],o[1]-q[1],z-pz); g.z0=z; (parent?J[parent]:r).add(g); g.home=g.position.clone(); return g; };
  const put=(j,part,o,mir)=>{ const m=new THREE.Mesh(rbPart(part,o,mir),mat); m.castShadow=m.receiveShadow=true; J[j].add(m); return m; };
  const ball=(j,x,y,z,s)=>{ const m=new THREE.Mesh(ball.g||(ball.g=new THREE.SphereGeometry(1,14,10)),dark); m.position.set(x,y,z); m.scale.setScalar(s); m.castShadow=true; J[j].add(m); };
  add('torso',null); put('torso','torso',[0,440,0]); put('torso','neck',[0,440,0]); add('head','torso'); put('head','head',[0,752,0]); put('head','fin',[0,752,0]); put('head','ear',[0,752,0]); put('head','ear',[0,752,0],1);
  for(const s of ['L','R']){ const L=s==='L', x=L?-1:1;
    add('leg'+s,'torso'); put('leg'+s,'thigh',[62,500,0],L); ball('leg'+s,x*-8,-4,4,34); add('shin'+s,'leg'+s,10); for(const n of ['shin','knee','kneeD','ankD']) put('shin'+s,n,n==='ankD'?[70,329,10]:[66,329,10],L); ball('shin'+s,0,0,0,24); add('foot'+s,'shin'+s,-16); put('foot'+s,'foot',[70,75,-16],L); ball('foot'+s,0,6,-2,22);
    add('armU'+s,'torso',-6); put('armU'+s,'pad',[0,0,0],L); put('armU'+s,'armU',[0,0,0],L); ball('armU'+s,x*-8,-8,0,30); add('armF'+s,'armU'+s,-6); put('armF'+s,'armF',[0,0,0],L); ball('armF'+s,0,0,0,17); add('hand'+s,'armF'+s,-6); put('hand'+s,'hand',[0,0,0],L); ball('hand'+s,0,0,0,13);
    for(const w of ['U','D']){ add('wing'+w+s,'torso',-84); put('wing'+w+s,'wing'+w,[0,0,0],L); }
    const rod=new THREE.Mesh(new THREE.CylinderGeometry(9,12,86,10),dark); rod.rotation.z=x*1.15; rod.position.set(x*98,232,-78); rod.castShadow=true; J.torso.add(rod);
    const e=new THREE.Object3D(); e.position.set(PALM[s][0],PALM[s][1],PALM[s][2]+6); J['hand'+s].add(e); J['palm'+s]=e; const f=new THREE.Object3D(); f.position.set(0,-74,8); J['foot'+s].add(f); J['jet'+s]=f; }
  r.J=J; const v=(a,b)=>new THREE.Vector3(RBJ[b][0]-RBJ[a][0],RBJ[b][1]-RBJ[a][1],0).normalize(); r.rest={}; for(const s of ['L','R']) r.rest[s]={u:v('armU'+s,'armF'+s),f:v('armF'+s,'hand'+s),h:new THREE.Vector3(PALM[s][0],PALM[s][1],0).normalize()};
  return r; }
const _I=new THREE.Quaternion(), _m4=new THREE.Matrix4();
// aim: {L:{to:Vector3 (robot space direction), k:0..1, kick:0..1}, R:…}
function poseRobot(r,t,aim){ const J=r.J, w=Math.sin(t*1.9); J.torso.position.set(J.torso.home.x,J.torso.home.y+w*5,0); J.torso.rotation.set(.05+w*.012,Math.sin(t*.9)*.03,0); J.head.rotation.set(Math.sin(t*1.3)*.03,Math.sin(t*.7)*.16,0);
  J.legL.rotation.set(-.1+w*.04,0,-.035); J.shinL.rotation.set(.42-w*.05,0,0); J.footL.rotation.set(.62,0,0); J.legR.rotation.set(.1-w*.04,0,.035); J.shinR.rotation.set(.2+w*.05,0,0); J.footR.rotation.set(.62,0,0);
  const fl=.1*Math.sin(t*2.3); J.wingUR.rotation.set(0,.42+fl,.04*w); J.wingUL.rotation.set(0,-.42-fl,-.04*w); J.wingDR.rotation.set(0,.5+fl*.6,.34); J.wingDL.rotation.set(0,-.5-fl*.6,-.34);
  let lean=0; for(const s of ['L','R']){ const a=aim?.[s]||{k:0,kick:0}, R=r.rest[s], sx=s==='L'?-1:1, k=a.k*a.k*(3-2*a.k), qu=new THREE.Quaternion().setFromEuler(new THREE.Euler(-.12+w*.04,0,sx*(-.12+w*.03))), qf=new THREE.Quaternion().setFromEuler(new THREE.Euler(-.35,0,0)), qh=new THREE.Quaternion();
    if(k>0){ const T=a.to.clone().normalize(), kb=a.kick*a.kick, U=T.clone().add(new THREE.Vector3(sx*(.22+.25*kb),-.28-.5*kb,0)).normalize(), F=T.clone().add(new THREE.Vector3(-sx*.06,.12+.55*kb,0)).normalize(); // world directions of upper arm and forearm
      const gu=new THREE.Quaternion().setFromUnitVectors(R.u,U), gf=new THREE.Quaternion().setFromUnitVectors(R.f,F); // the palm looks at the target, fingers up
      const z=T.clone(), up=new THREE.Vector3(sx*.25,1,0), y=up.addScaledVector(z,-up.dot(z)).normalize(), x=y.clone().cross(z), hr=Math.atan2(R.h.y,R.h.x), gh=new THREE.Quaternion().setFromRotationMatrix(_m4.makeBasis(x,y,z)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),Math.PI/2-hr));
      const tq=J.torso.quaternion.clone().invert(); gu.premultiply(tq); gf.premultiply(tq); gh.premultiply(tq); qu.slerp(gu,k); qf.slerp(gu.clone().invert().multiply(gf),k); qh.slerp(gf.clone().invert().multiply(gh),k); lean+=sx*k*(1-a.kick)*.05; }
    J['armU'+s].quaternion.copy(qu); J['armF'+s].quaternion.copy(qf); J['hand'+s].quaternion.copy(qh); }
  const kk=Math.max(aim?.L?.kick||0,aim?.R?.kick||0)**2; J.torso.rotation.x+=-.1*kk; J.torso.rotation.y+=lean; J.torso.position.z=-14*kk; }
