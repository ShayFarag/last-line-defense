// Light, particles, lightning and the film pipeline (HDR render -> bloom -> ACES tone map -> vignette and grain).
const NP=1100, parts=[]; let pts, pA;
function initFx(){
  const g=new THREE.BufferGeometry(); pA={p:new Float32Array(NP*3),c:new Float32Array(NP*4),s:new Float32Array(NP)}; g.setAttribute('position',new THREE.BufferAttribute(pA.p,3)); g.setAttribute('aC',new THREE.BufferAttribute(pA.c,4)); g.setAttribute('aS',new THREE.BufferAttribute(pA.s,1));
  pts=new THREE.Points(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{uH:{value:800}},
    vertexShader:'attribute vec4 aC; attribute float aS; varying vec4 vC; uniform float uH; void main(){ vC=aC; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; vec4 n=projectionMatrix*vec4(m.xy,min(m.z+aS*.6,-.2),1.); gl_Position.z=n.z/n.w*gl_Position.w; gl_PointSize=aS*uH/-m.z; }',
    fragmentShader:'varying vec4 vC; void main(){ vec2 q=gl_PointCoord-.5; float d=length(q)*2.; if(vC.a>1.5){ float k=cos(atan(q.y,q.x)*5.+vC.r*9.)*.24+.7, e=d/k; if(e>1.) discard; gl_FragColor=vec4(mix(vC.rgb,vec3(1.,.97,.8),smoothstep(.62,.35,e)),1.)*min(1.,vC.a-2.+.35); } else if(vC.a>0.){ float a=smoothstep(1.,.86,d), l=.72+.42*smoothstep(.62,.5,length(q-vec2(-.1,-.12))*1.35); gl_FragColor=vec4(vC.rgb*l,vC.a)*a; } else gl_FragColor=vC*pow(max(0.,1.-d),1.6); }'})); pts.frustumCulled=false; pts.renderOrder=5; scene.add(pts);
}
const _c={}; const rgb=(h,k=1)=>{ const c=_c[h]||(_c[h]=new THREE.Color(h)); return [c.r*k,c.g*k,c.b*k]; };
function part(o){ if(parts.length<NP) parts.push(Object.assign({vx:0,vy:0,vz:0,g:0,drag:1,add:1,s0:.1,s1:.02,l:o.t},o)); }
function burst(x,y,z,c,n=8,v=2){ for(let i=0;i<n;i++){ const a=rnd(6.28),q=rnd(v,.3); part({x,y,z,vx:Math.cos(a)*q,vy:rnd(v*1.4,.2),vz:Math.sin(a)*q,g:6,t:rnd(.55,.2),c:rgb(c,1),star:1,s0:rnd(.24,.12),s1:.04}); } }
const LIFT={'#6b655c':'#d9d5ca','#8a8494':'#d9d5ca','#5a544c':'#d9d5ca','#26221f':'#e9dfd0','#2a2c33':'#b8b8c4','#33363f':'#c8d0e0','#241a1c':'#8a7a78','#3a1458':'#a66fe0','#141214':'#8d8a90','#c8ced2':'#ffffff'}; // light, solid cartoon dust
function smoke(x,y,z,n,s=.4,c='#e8dcc4',a=.8,v=.5){ for(let i=0;i<n;i++) part({x:x+rnd(.12,-.12),y,z:z+rnd(.12,-.12),vx:rnd(v,-v),vy:rnd(v*1.7,v*.4),vz:rnd(v,-v),drag:.96,t:rnd(1.3,.6),c:rgb(LIFT[c]||c,1),add:0,a:Math.min(.9,a+.35),s0:s*.85,s1:s*.5}); }
function ichor(x,y,z,n,v=2){ for(let i=0;i<n;i++){ const a=rnd(6.28),q=rnd(v); part({x,y,z,vx:Math.cos(a)*q,vy:rnd(v*1.2,.3),vz:Math.sin(a)*q,g:8,t:rnd(.6,.3),c:rgb('#8a3aa8',1),add:0,a:.95,s0:rnd(.13,.05),s1:.04}); } }
function flame(x,y,z,s=1){ part({x:x+rnd(.1,-.1)*s,y,z:z+rnd(.1,-.1)*s,vy:rnd(.9,.4)*s,vx:rnd(.15,-.15),t:rnd(.7,.35),c:rgb(Math.random()<.4?'#ffd23c':'#ff7a1f',1.15),add:0,a:.95,s0:.3*s,s1:.05}); }
function stepFx(d){ let n=0; for(let i=parts.length;i--;){ const p=parts[i]; p.t-=d; if(p.t<=0){ parts[i]=parts[parts.length-1]; parts.pop(); continue; } p.vy-=p.g*d; const q=p.drag<1?p.drag**(d*60):1; p.vx*=q; p.vy*=q; p.vz*=q; p.x+=p.vx*d; p.y+=p.vy*d; p.z+=p.vz*d; if(p.g&&p.y<.02&&p.x>-.6&&p.x<COLS-.4&&p.z>-.6&&p.z<ROWS-.4){ p.y=.02; p.vy*=-.35; p.vx*=.6; p.vz*=.6; } }
  for(const p of parts){ const k=p.t/p.l, f=p.add?k:Math.min(1,k*1.6)*Math.min(1,(1-k)*8+.3)*p.a, j=n*4; pA.p[n*3]=p.x; pA.p[n*3+1]=p.y; pA.p[n*3+2]=p.z; pA.c[j]=p.c[0]*f; pA.c[j+1]=p.c[1]*f; pA.c[j+2]=p.c[2]*f; pA.c[j+3]=p.add?0:f; if(p.star){ pA.c[j]=p.c[0]; pA.c[j+1]=p.c[1]; pA.c[j+2]=p.c[2]; pA.c[j+3]=2.01+Math.min(.98,k*2); } pA.s[n++]=p.s1+(p.s0-p.s1)*k; }
  const g=pts.geometry; g.setDrawRange(0,n); g.attributes.position.needsUpdate=g.attributes.aC.needsUpdate=g.attributes.aS.needsUpdate=true; }

// solid pieces that fly, bounce and shrink; soot left on the ground; soft contact shadows under every figure
const bits=[], NBIT=170, soot=[], NSOOT=34, NSH=110; let bitM, sootM, shM;
function initBits(){ const I=(g,m,n)=>{ const i=new THREE.InstancedMesh(g,m,n); i.frustumCulled=false; i.count=0; scene.add(i); return i; };
  bitM=I(new THREE.IcosahedronGeometry(1,0),new THREE.MeshStandardMaterial({flatShading:true,roughness:.6}),NBIT); bitM.setColorAt(0,new THREE.Color()); bitM.castShadow=true;
  const blot=tex(128,128,c=>{ for(let i=0;i<60;i++){ const a=i*2.4,r=(i%7)*6,x=64+Math.cos(a)*r,y=64+Math.sin(a)*r,q=12+i%5*4,k=c.createRadialGradient(x,y,0,x,y,q); k.addColorStop(0,'rgba(0,0,0,.2)'); k.addColorStop(1,'rgba(0,0,0,0)'); c.fillStyle=k; c.fillRect(0,0,128,128); } }), soft=tex(64,64,c=>{ const k=c.createRadialGradient(32,32,0,32,32,32); k.addColorStop(0,'rgba(0,0,0,.85)'); k.addColorStop(.5,'rgba(0,0,0,.5)'); k.addColorStop(1,'rgba(0,0,0,0)'); c.fillStyle=k; c.fillRect(0,0,64,64); });
  const flat=()=>new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2); sootM=I(flat(),new THREE.MeshBasicMaterial({map:blot,transparent:true,depthWrite:false,color:'#1d1a1e'}),NSOOT); shM=I(flat(),new THREE.MeshBasicMaterial({map:soft,transparent:true,depthWrite:false,color:'#1b1c2a',opacity:.55}),NSH); sootM.renderOrder=1; shM.renderOrder=2; }
function shards(x,y,z,cols,n=9,s=1){ for(let i=0;i<n&&bits.length<NBIT;i++){ const a=rnd(6.28),q=rnd(2.6,.8)*Math.sqrt(s); bits.push({x,y,z,vx:Math.cos(a)*q,vy:rnd(4.2,1.8)*Math.sqrt(s),vz:Math.sin(a)*q,r:rnd(6),w:rnd(16,6),s:rnd(.085,.04)*s,t:rnd(1.5,.9),c:cols[i%cols.length]}); } }
function scorch(x,z,s=1){ if(soot.length>=NSOOT) soot.shift(); soot.push({x,z,s,a:rnd(6),t:5}); }
// a creature bursting: flash, sparks, coloured pieces, a round puff that rises, and smoke that lies on the ground
function blast(x,y,z,cols,big=1){ part({x,y,z,t:.14,c:rgb('#ffd860',1),star:1,s0:1.5*big,s1:.7}); flash(x,y+.5,z,'#ffb060',7*big); burst(x,y,z,'#ffb050',Math.round(12*big),3.2); shards(x,y,z,cols,Math.round(9*big),big); scorch(x,z,big);
  for(let i=0;i<7*big;i++){ const a=i/7*6.28+rnd(.5); part({x:x+Math.cos(a)*.12*big,y,z:z+Math.sin(a)*.12*big,vx:Math.cos(a)*rnd(1.7,.9),vy:rnd(1.3,.4),vz:Math.sin(a)*rnd(1.7,.9),drag:.9,t:rnd(.75,.45),c:rgb(i%3?'#efe2c8':'#ffffff',1),add:0,a:.9,s0:.1*big,s1:.5*big}); }
  for(let i=0;i<4*big;i++) part({x:x+rnd(.3,-.3)*big,y:.12,z:z+rnd(.3,-.3)*big,vx:rnd(.16,-.16),vy:rnd(.12,.03),vz:rnd(.16,-.16),t:rnd(3.4,2),c:rgb('#c9c6bd',1),add:0,a:.5,s0:.3*big,s1:.85*big}); }
// a rocket hit: white flash, rolling fireball, shock ring, sparks and debris, then a dark column of smoke
function boom(x,y,z,s=1){ part({x,y,z,t:.13,c:rgb('#fff3c4',1.6),star:1,s0:1.45*s,s1:.7}); part({x,y,z,t:.2,c:rgb('#ffb040',2.4),s0:3*s,s1:.6}); flash(x,y+.6,z,'#ffa040',16*s); ring(x,z,1.25*s,'#ffe2a8'); ring(x,z,.8*s,'#ff8a3c');
  for(let i=0;i<15*s;i++){ const a=rnd(6.28),q=rnd(2.3,.5)*s, hot=i%3; part({x:x+Math.cos(a)*.08,y:y+rnd(.12,-.05),z:z+Math.sin(a)*.08,vx:Math.cos(a)*q,vy:rnd(2.2,.3)*s,vz:Math.sin(a)*q,drag:.87,t:rnd(.62,.3),c:rgb(hot?hot>1?'#ff6a1c':'#ff9a2a':'#ffe07a',1.25),add:0,a:1,s0:rnd(.62,.36)*s,s1:rnd(.24,.12)*s}); }
  for(let i=0;i<9*s;i++) part({x:x+rnd(.3,-.3)*s,y:y+rnd(.35),z:z+rnd(.3,-.3)*s,vx:rnd(.45,-.45),vy:rnd(1.5,.55),vz:rnd(.45,-.45),drag:.965,t:rnd(1.7,.85),c:rgb(i%3?'#4b4650':'#77707a',1),add:0,a:.8,s0:rnd(.3,.16)*s,s1:rnd(.85,.5)*s});
  for(let i=0;i<14*s;i++){ const a=rnd(6.28),q=rnd(5,2)*s; part({x,y,z,vx:Math.cos(a)*q,vy:rnd(4.6,1.2)*s,vz:Math.sin(a)*q,g:9,t:rnd(.75,.35),c:rgb('#ffd27a',2.6),s0:.13,s1:.03}); }
  shards(x,y,z,['#5a5d68','#8a8d95','#ff8a3c'],Math.round(9*s),1.15*s); scorch(x,z,1.25*s); shake=Math.max(shake,.17*s); snd('blast',x/CX-1,.75+.25*s); }
function stepBits(d,q){ let n=0; for(let i=bits.length;i--;){ const b=bits[i]; b.t-=d; if(b.t<=0){ bits.splice(i,1); continue; } b.vy-=11*d; b.x+=b.vx*d; b.y+=b.vy*d; b.z+=b.vz*d; b.r+=b.w*d; if(b.y<b.s*.7&&b.x>-.6&&b.x<COLS-.4&&b.z>-.6&&b.z<ROWS-.4){ b.y=b.s*.7; b.vy*=-.42; b.vx*=.62; b.vz*=.62; b.w*=.6; } }
  for(const b of bits){ q.position.set(b.x,b.y,b.z); q.rotation.set(b.r,b.r*.7,0); const s=b.s*Math.min(1,b.t*3); q.scale.set(s,s*.7,s*1.2); q.updateMatrix(); bitM.setMatrixAt(n,q.matrix); const c=rgb(b.c); bitM.instanceColor.setXYZ(n++,c[0],c[1],c[2]); } bitM.count=n; bitM.instanceMatrix.needsUpdate=bitM.instanceColor.needsUpdate=true;
  n=0; for(let i=soot.length;i--;){ soot[i].t-=d; if(soot[i].t<=0) soot.splice(i,1); } for(const o of soot){ const s=1.05*o.s*Math.min(1,o.t/1.6); q.position.set(o.x,.022+n*.0002,o.z); q.rotation.set(0,o.a,0); q.scale.set(s,1,s); q.updateMatrix(); sootM.setMatrixAt(n++,q.matrix); } sootM.count=n; sootM.instanceMatrix.needsUpdate=true;
  n=0; const put=(x,z,s,sz=s)=>{ if(n>=NSH) return; q.position.set(x,.03,z); q.rotation.set(0,0,0); q.scale.set(s,1,sz); q.updateMatrix(); shM.setMatrixAt(n++,q.matrix); };
  for(const t of towers) if(!t.hi) put(t.x,t.z,1.5); for(const s of sols) put(s.x,s.z,.5); for(const e of foes) if(!e.dead||e.dead>.9) put(e.x+(e.ox||0),e.z+(e.oz||0),(e.fly?.6:.86)*e.size*(e.boss?1.05:1)); if(hero&&!hero.dead) put(hero.x,hero.z,.62); shM.count=n; shM.instanceMatrix.needsUpdate=true; q.scale.set(1,1,1); }

/* lightning and beams: HDR strips, instanced */
const beams=[], NB=1000; let beamM, haloM, upp=.01;
function beam(a,b,c,w=.02,l=.1,k=1,px=1){ if(beams.length<NB) beams.push({a:a.clone?a.clone():a,b:b.clone?b.clone():b,c:rgb(c,k),w,px,t:l,l}); }
// fractal arc with side branches
function arc(a,b,{w=.012,l=.06,c='#58b8ff',jag=.2,forks=1,k=1,px=1}={}){
  const n=2**(a.distanceTo(b)>1?4:3), P=[a]; const L=a.distanceTo(b)*jag; for(let i=1;i<n;i++) P[i]=null; P[n]=b;
  for(let s=n,amp=L;s>1;s/=2,amp*=.55) for(let i=0;i<n;i+=s) P[i+s/2]=P[i].clone().lerp(P[i+s],.5).add(V(rnd(amp,-amp)*.6,rnd(amp,-amp)*.6,rnd(amp,-amp)*.6));
  for(let i=0;i<n;i++) beam(P[i],P[i+1],c,w*(1-.35*i/n),l,k,px*(1-.25*i/n));
  for(let f=0;f<forks;f++){ const i=1+Math.floor(rnd(n-1)), d=b.clone().sub(a).multiplyScalar(rnd(.4,.15)).add(V(rnd(L,-L)*1.6,rnd(L,-L),rnd(L,-L)*1.6)); let q=P[i]; for(let j=0;j<6;j++){ const e=q.clone().addScaledVector(d,.17).add(V(rnd(L,-L)*.2,rnd(L,-L)*.2,rnd(L,-L)*.2)); beam(q,e,c,w*.5,l*.8,k*.8,px*.5); q=e; } }
}
// a thunderbolt between two points: a hot channel, a slower after-image, side branches
function thunderbolt(a,b,big=1,jag=.1){ const o={c:'#6db4ff',jag}; arc(a,b,{...o,w:.026*big,px:2.5*big,l:.15,forks:3,k:.75}); arc(a,b,{...o,w:.011*big,px:1.2*big,l:.32,forks:1,k:.5}); }
function impact(x,y,z,big=1){ part({x,y:y+.05,z,t:.16,c:rgb('#7fd0ff',1),star:1,s0:.9*big,s1:.4}); burst(x,y,z,'#b5dcff',Math.round(9*big),3); smoke(x,y,z,1+Math.round(big),.3,'#2b2d33',.45,.35); flash(x,y+.7,z,'#8fc8ff',4*big); }
function strike(x,z,y=.1,big=1){ thunderbolt(V(x+rnd(1.3,-1.3),8.5,z+rnd(1.3,-1.3)),V(x,y,z),big); impact(x,y,z,big); }
const lamps=[]; let lampN=0; function flash(x,y,z,c,p=20){ const l=lamps[lampN++%lamps.length]; l.position.set(x,y,z); l.color.set(c); l.intensity=p*.2; }
function stepBeams(d,q){ let n=0; for(let i=beams.length;i--;){ const b=beams[i]; if(b.f) b.t-=d; b.f=1; if(b.t<=0){ beams[i]=beams[beams.length-1]; beams.pop(); } }
  const dim=Math.min(1,Math.sqrt(170/Math.max(1,beams.length))); for(const b of beams){ const f=dim*Math.min(1,b.t/b.l*1.5), w=Math.max(b.w,upp*b.px)*(.35+.65*f); q.position.copy(b.a).lerp(b.b,.5); q.lookAt(b.b); const l=b.a.distanceTo(b.b)*1.04; q.scale.set(w,w,l); q.updateMatrix(); beamM.setMatrixAt(n,q.matrix); beamM.instanceColor.setXYZ(n,1.7*f+b.c[0]*1.9,1.7*f+b.c[1]*1.9,1.7*f+b.c[2]*1.9); q.scale.set(w*3,w*3,l); q.updateMatrix(); haloM.setMatrixAt(n,q.matrix); haloM.instanceColor.setXYZ(n++,b.c[0]*1.25,b.c[1]*1.25,b.c[2]*1.25); }
  for(const m of [beamM,haloM]){ m.count=n; m.instanceMatrix.needsUpdate=true; m.instanceColor.needsUpdate=true; } for(const l of lamps) l.intensity*=Math.exp(-d*11); }

/* post processing */
const post={on:false};
function initPost(){
  if(!ren.capabilities.isWebGL2||!(ren.extensions.has('EXT_color_buffer_float')||ren.extensions.has('EXT_color_buffer_half_float'))) return;
  const vs='varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', sm=(f,un)=>new THREE.ShaderMaterial({vertexShader:vs,fragmentShader:'varying vec2 u;'+f,uniforms:un,depthTest:false,depthWrite:false}), T=()=>({value:null}), V2=()=>({value:new THREE.Vector2()});
  post.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1); post.q=new THREE.Mesh(new THREE.PlaneGeometry(2,2)); post.q.frustumCulled=false; post.sc=new THREE.Scene(); post.sc.add(post.q);
  post.br=sm('uniform sampler2D t; uniform vec2 p; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(float(i%2)-.5,float(i/2)-.5)*2.; vec3 s=min(texture2D(t,u+o*p).rgb,vec3(12.)); c+=s*smoothstep(1.3,2.6,max(s.r,max(s.g,s.b))); } gl_FragColor=vec4(c*.25,1.); }',{t:T(),p:V2()});
  post.bl=sm('uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,u).rgb*.227; c+=(texture2D(t,u+d*1.385).rgb+texture2D(t,u-d*1.385).rgb)*.316; c+=(texture2D(t,u+d*3.231).rgb+texture2D(t,u-d*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }',{t:T(),d:V2()});
  post.co=sm('uniform sampler2D t,a,b,e; uniform float s; vec3 tone(vec3 c){ float p=max(c.r,max(c.g,c.b)); if(p<.76) return c; float q=1.-.0576/(p+.24-.76); c*=q/p; return mix(c,vec3(q),1.-1./(.15*(p-q)+1.)); } void main(){ vec3 c=texture2D(t,u).rgb+(texture2D(a,u).rgb*.5+texture2D(b,u).rgb*.5+texture2D(e,u).rgb*.4)*.4; float v=length((u-.5)*vec2(1.,.9)); c*=1.-.16*smoothstep(.5,.9,v); c=tone(c); c=max(mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.1),0.); c=pow(c,vec3(1./2.2)); float n=fract(sin(dot(u+s,vec2(12.9898,78.233)))*43758.5453); gl_FragColor=vec4(c+(n-.5)*.004,1.); }',{t:T(),a:T(),b:T(),e:T(),s:{value:0}});
  post.on=true;
}
function sizePost(w,h){ if(!post.on) return; post.rt&&[post.rt,...post.lv.flat()].forEach(r=>r.dispose()); const o={type:THREE.HalfFloatType,depthBuffer:false}; post.rt=new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,samples:4}); post.lv=[4,10,26].map(k=>[0,1].map(()=>new THREE.WebGLRenderTarget(Math.max(4,w/k|0),Math.max(4,h/k|0),o))); }
function pass(m,rt){ post.q.material=m; ren.setRenderTarget(rt); ren.render(post.sc,post.cam); }
function film(){
  if(!post.on) return ren.render(scene,cam); ren.setRenderTarget(post.rt); ren.render(scene,cam); let src=post.rt; const sh=ren.shadowMap.autoUpdate; ren.shadowMap.autoUpdate=false;
  post.lv.forEach(([x,y],i)=>{ if(i){ post.bl.uniforms.t.value=src.texture; post.bl.uniforms.d.value.set(1/src.width,0); pass(post.bl,x); } else { post.br.uniforms.t.value=src.texture; post.br.uniforms.p.value.set(1/src.width,1/src.height); pass(post.br,x); } for(let k=0;k<2;k++){ post.bl.uniforms.t.value=x.texture; post.bl.uniforms.d.value.set((k+1)/x.width,0); pass(post.bl,y); post.bl.uniforms.t.value=y.texture; post.bl.uniforms.d.value.set(0,(k+1)/x.height); pass(post.bl,x); } src=x; });
  const U=post.co.uniforms; U.t.value=post.rt.texture; U.a.value=post.lv[0][0].texture; U.b.value=post.lv[1][0].texture; U.e.value=post.lv[2][0].texture; U.s.value=Math.random(); pass(post.co,null); ren.shadowMap.autoUpdate=sh;
}
