// Sound design: every effect is rendered once into a sample from noise, resonators and distortion, then mixed through a hall reverb.
let ac=null, mute=false, SM=null, master, wetBus, zapG=null, musG=null; const lastS={};
const sat=x=>Math.tanh(x);
function sample(d,f,norm=.9){ const n=Math.floor(ac.sampleRate*d), b=ac.createBuffer(1,n,ac.sampleRate), a=b.getChannelData(0); let mx=1e-6; for(let i=0;i<n;i++){ a[i]=f(i/ac.sampleRate,i); mx=Math.max(mx,Math.abs(a[i])); } for(let i=0;i<n;i++) a[i]*=norm/mx*Math.min(1,(n-i)/400); return b; }
const lp=()=>{ let y=0; return (x,c)=>y+=(x-y)*Math.min(1,6.2832*c/ac.sampleRate); };
const bp=()=>{ let l=0,b=0; return (x,c,q)=>{ const f=2*Math.sin(Math.PI*Math.min(c,ac.sampleRate*.22)/ac.sampleRate); l+=f*b; const h=x-l-b/q; b+=f*h; return b; }; };
const wn=()=>Math.random()*2-1;
function voice(d,f0,f1,form,rough,env){ let ph=0,j=1; const F=form.map(()=>bp()), br=bp(), out=lp(); return sample(d,t=>{ const k=t/d, f=(f0+(f1-f0)*k)*(1+.07*Math.sin(t*23)+.05*Math.sin(t*61)); ph+=f*j/ac.sampleRate; if(ph>1){ ph-=1; j=1+rough*wn(); } const src=(1-2*ph)*Math.exp(-ph*3)*1.4+wn()*.35; let s=0; form.forEach((c,i)=>s+=F[i](src,c*(1+.22*Math.sin(k*3.1)),5)/(1+i*.7)); s+=br(wn(),2600,1.2)*.08; return sat(out(s*2.4,4200)*1.5)*env(k); }); }
function makeSamples(){
  const S={}, a1=lp(),a2=lp(),a3=lp(),a4=lp();
  { let g=1,next=0; S.thunder=sample(3.2,t=>{ if(t>next){ next=t+Math.random()*.12; g=.35+Math.random()*.9; } const w=wn(), crack=w*Math.exp(-t*16)*1.6+(t<.5?w*Math.exp(-((t*9)%1)*9)*Math.exp(-t*6)*.8:0), rum=a2(a1(w,220),130)*22*g*Math.exp(-t*1.25)*Math.min(1,t*9); return sat(crack+rum); }); }
  { let g=1,nx=0; const l=lp(),r1=lp(),r2=lp(); S.crack=sample(1.5,t=>{ if(t>nx){ nx=t+.015+Math.random()*.06; g=Math.random(); } const w=wn(); return sat((w-.5*l(w,900))*(Math.exp(-t*30)*2+g*Math.exp(-t*9)*.9)+r2(r1(w,300),190)*16*Math.exp(-t*3.2)*Math.min(1,t*20)); }); }
  { const E=[]; for(let t=0;t<3;t+=-Math.log(Math.random())*.011) E.push([t,Math.random()**2.2,150+Math.random()*900]); let k=0,e=0,dec=300,h=0,m=lp(),q=0; S.zap=sample(3,t=>{ while(k<E.length&&E[k][0]<=t){ e=Math.max(e,E[k][1]); dec=E[k][2]; k++; } e*=1-dec/ac.sampleRate; const w=wn(), hi=w-h; h+=(w-h)*.25; q=m(Math.random(),14); const hum=sat(3*Math.sin(6.2832*100*t)+1.6*Math.sin(6.2832*200*t+1)+1.1*Math.sin(6.2832*300*t))*(.12+q*.25); return sat(hi*e*1.7+hum+hi*.07*q); }); }
  { let p=0,p2=0,l=lp(),n1=bp(); S.laser=sample(1.1,t=>{ const f=90+1500*Math.exp(-t*15); p+=f/ac.sampleRate; p2+=f*1.507/ac.sampleRate; const body=Math.sin(6.2832*(p+.7*Math.sin(6.2832*p2)*Math.exp(-t*7))), siz=n1(wn(),5200-3000*t,1.5)*Math.exp(-t*5), sub=Math.sin(6.2832*(48*t+6*(1-Math.exp(-t*18))))*Math.exp(-t*7); return sat(l(body,3200)*Math.exp(-t*8)*1.3+siz*.8+sub*1.6); }); }
  S.growl=voice(.85,78,58,[420,900,2100],.35,k=>Math.sin(Math.min(1,k*3)*1.571)*(1-k)**.8);
  S.snarl=voice(.5,130,95,[650,1300,2700],.45,k=>Math.min(1,k*9)*(1-k));
  S.die=voice(1.05,120,40,[520,1000,2300],.5,k=>Math.min(1,k*14)*(1-k)**1.4);
  S.screech=voice(.6,410,260,[1500,2700,4100],.3,k=>Math.min(1,k*8)*(1-k));
  S.roar=voice(2.7,66,38,[300,640,1500],.55,k=>Math.min(1,k*6)*(1-k)**.7*(1+.3*Math.sin(k*70)));
  { const l=lp(); S.hit=sample(.32,t=>sat(l(wn(),1500*Math.exp(-t*20)+90)*4*Math.exp(-t*17)+Math.sin(6.2832*(62*t+3*(1-Math.exp(-t*30))))*Math.exp(-t*15))); }
  { const l=lp(); S.step=sample(.7,t=>sat(Math.sin(6.2832*(36*t+2.6*(1-Math.exp(-t*22))))*Math.exp(-t*7)*1.6+l(wn(),300)*3*Math.exp(-t*12))); }
  { const fr=[211,337,563,871,1423,2210,3190], l=bp(); S.build=sample(1.2,t=>{ let s=0; fr.forEach((f,i)=>s+=Math.sin(6.2832*f*t+i)*Math.exp(-t*(5+i*2.4))/(1+i*.4)); return sat(s*.7+wn()*Math.exp(-t*60)+l(wn(),700+900*t,3)*.35*Math.exp(-t*3)+Math.sin(6.2832*52*t)*Math.exp(-t*12)*1.3); }); }
  { const b=bp(); S.whoosh=sample(.42,t=>b(wn(),500+2600*Math.sin(t/.42*3.1416),1.3)*Math.sin(t/.42*3.1416)**1.6); }
  { const b=bp(); S.web=sample(.5,t=>sat(b(wn(),3400*Math.exp(-t*5)+400,1.6)*Math.exp(-t*7)*1.8+wn()*Math.exp(-t*140)*.9)); }
  { const b=bp(),l=lp(); S.up=sample(1.7,t=>{ const k=Math.min(1,t/.55); return sat(Math.sin(6.2832*(45+30*k)*t)*k*Math.exp(-Math.max(0,t-.55)*4)*1.3+b(wn(),300+3800*k*k,2)*k*k*Math.exp(-Math.max(0,t-.55)*6)+(t>.55?l(wn(),900)*4*Math.exp(-(t-.55)*8):0)); }); }
  { const l=lp(); S.taiko=sample(1.3,t=>sat(Math.sin(6.2832*(54*t+3.6*(1-Math.exp(-t*20))))*Math.exp(-t*4.2)*1.5+Math.sin(6.2832*(111*t+2*(1-Math.exp(-t*30))))*Math.exp(-t*9)*.5+l(wn(),1100*Math.exp(-t*12)+120)*2.4*Math.exp(-t*15))); }
  { const l=lp(); S.boom=sample(2.6,t=>sat(Math.sin(6.2832*(29*t+4*(1-Math.exp(-t*7))))*Math.exp(-t*1.9)*1.6+l(wn(),900*Math.exp(-t*5)+70)*5*Math.exp(-t*3))); }
  { const l=lp(),b=lp(); let g=1,nx=0; S.blast=sample(2,t=>{ if(t>nx){ nx=t+.02+Math.random()*.07; g=Math.random(); } const w=wn(); return sat(w*Math.exp(-t*55)*2.2+l(w,2600*Math.exp(-t*7)+110)*5*Math.exp(-t*4.2)+Math.sin(6.2832*(38*t+5*(1-Math.exp(-t*11))))*Math.exp(-t*3.4)*1.8+(w-b(w,1400))*g*Math.exp(-t*3)*.28); }); }
  { const l=lp(),b=bp(); S.jet=sample(.9,t=>sat(l(wn(),500+3800*Math.min(1,t*5)*Math.exp(-t*2))*2.6*Math.min(1,t*30)*Math.exp(-t*3.6)+b(wn(),900+2600*t,2)*.5*Math.exp(-t*3))); }
  { let ph=[0,0,0,0,0],l=lp(); S.horn=sample(3.4,t=>{ let s=0; [55,55.35,82.6,110.4,54.6].forEach((f,i)=>{ ph[i]=(ph[i]+f/ac.sampleRate)%1; s+=ph[i]*2-1; }); const e=Math.min(1,t/.12)*(t<1.7?1:Math.exp(-(t-1.7)*2.4)); return sat(l(s,180+1500*Math.min(1,t/.35)*Math.exp(-t*.55))*1.3)*e; }); }
  return S;
}
// name -> [sample, volume, rate low, rate high, minimum gap, reverb]
const FXS={ blast:['blast',.75,.88,1.12,.06,.5],jet:['jet',.4,.9,1.15,.06,.3], laser:['laser',.5,.86,1,.09,.35],leap:['whoosh',.35,.9,1.2,.08,.2],bite:['snarl',.32,1.1,1.4,.12,.25],web:['web',.32,.85,1.15,.1,.2],pop:['die',.36,.8,1.35,.09,.35],flydie:['screech',.3,.8,1.1,.1,.4],hit:['hit',.4,.85,1.2,.07,.12],growl:['growl',.26,.75,1.2,.6,.4],build:['build',.45,.92,1.05,.05,.35],up:['up',.55,.95,1.05,.05,.4],hurt:['boom',.7,.95,1.05,.2,.5],wave:['horn',.5,1,1,.5,.6],boss:['roar',.95,.92,1,.5,.7],win:['horn',.45,1.335,1.335,.5,.6],gun:['crack',.3,1.5,1.9,.09,.15],thunder:['thunder',.85,.85,1.15,.12,.55],crack:['crack',.6,.75,1.3,.07,.55],step:['step',.5,.85,1.05,.1,.25],ui:['hit',.14,1.6,1.7,.03,.05] };
function snd(k,x=0,vol=1){
  if(mute||!ac||!SM||ac.state!=='running') return; const [n,v,a,b,gap,wet]=FXS[k], t=ac.currentTime; if(t-(lastS[k]||-9)<gap||(voices>26&&v<.6)) return; lastS[k]=t;
  const s=ac.createBufferSource(), g=ac.createGain(), p=ac.createStereoPanner?ac.createStereoPanner():ac.createGain(), w=ac.createGain(); s.buffer=SM[n]; s.playbackRate.value=a+Math.random()*(b-a); g.gain.value=v*vol; if(p.pan) p.pan.value=clamp(x,-.8,.8); w.gain.value=wet; s.connect(g).connect(p).connect(master); p.connect(w).connect(wetBus); voices++; const me=ac; s.onended=()=>{ if(ac===me) voices--; [s,g,p,w].forEach(n=>n.disconnect()); }; s.start(t);
}
let voices=0, dead=0;
// Phones only unlock sound on a finished tap, and may suspend it after a call or an app switch. If it will not resume, start again.
function wake(){
  try{ if(navigator.audioSession) navigator.audioSession.type='playback'; }catch(e){}
  try{ if(ac&&ac.state==='running'){ dead=0; return; } if(ac&&(ac.state==='closed'||dead>=3)){ try{ ac.close(); }catch(e){} ac=null; SM=null; zapG=null; musG=null; beatT=0; dead=0; voices=0; for(const k in lastS) delete lastS[k]; }
    if(!ac){ ac=new (window.AudioContext||window.webkitAudioContext)(); const c=ac.createDynamicsCompressor(); c.threshold.value=-16; c.ratio.value=5; c.connect(ac.destination); master=ac.createGain(); master.gain.value=.85; master.connect(c);
      const ir=ac.createBuffer(2,ac.sampleRate*2.4,ac.sampleRate); for(let ch=0;ch<2;ch++){ const a=ir.getChannelData(ch); let y=0; for(let i=0;i<a.length;i++){ const k=i/a.length; y+=(wn()-y)*(.75-.6*k); a[i]=y*(1-k)**3.2; } } const cv=ac.createConvolver(); cv.buffer=ir; wetBus=ac.createGain(); wetBus.gain.value=.55; wetBus.connect(cv).connect(master);
      musG=ac.createGain(); musG.gain.value=0; musG.connect(master); const mw=ac.createGain(); mw.gain.value=.5; musG.connect(mw).connect(wetBus);
      const me=ac; setTimeout(()=>{ if(ac!==me) return; SM=makeSamples(); zapG=ac.createGain(); zapG.gain.value=0; const z=ac.createBufferSource(); z.buffer=SM.zap; z.loop=true; z.connect(zapG).connect(master); const zw=ac.createGain(); zw.gain.value=.25; zapG.connect(zw).connect(wetBus); z.start(); },30); }
    dead++; ac.resume().catch(()=>{}); }catch(e){}
}
function hum(level){ if(zapG) zapG.gain.setTargetAtTime(mute?0:level,ac.currentTime,level?.03:.09); }

/* ---------- score: low strings, brass and war drums in D minor ---------- */
let beatT=0,beatN=0; const ROOT=[38,34,36,33], RIFF=[0,0,7,0,0,8,7,3], hz=n=>440*2**((n-69)/12);
function strings(n,t,d,v,cut,att){ const f=ac.createBiquadFilter(),g=ac.createGain(); f.type='lowpass'; f.frequency.setValueAtTime(cut*.45,t); f.frequency.linearRampToValueAtTime(cut,t+att*1.5); f.frequency.linearRampToValueAtTime(cut*.35,t+d); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(v,t+att); g.gain.setTargetAtTime(0,t+d*.65,d*.16); f.connect(g).connect(musG); for(const c of [-11,-4,5,12]){ const o=ac.createOscillator(); o.type='sawtooth'; o.frequency.value=hz(n); o.detune.value=c+wn()*2; o.connect(f); o.start(t); o.stop(t+d+.2); } }
function taiko(t,v,r=1){ if(!SM) return; const s=ac.createBufferSource(),g=ac.createGain(); s.buffer=SM.taiko; s.playbackRate.value=r*(.97+Math.random()*.06); g.gain.value=v; s.connect(g).connect(musG); s.start(t); }
function score(fight,boss,quiet){
  if(!ac||!SM||ac.state!=='running') return; musG.gain.setTargetAtTime(mute||quiet?0:boss?.62:fight?.5:.3,ac.currentTime,.4); if(beatT<ac.currentTime) beatT=ac.currentTime+.06;
  while(beatT<ac.currentTime+.45){ const n=beatN%16, r=ROOT[Math.floor(beatN/16)%4], t=beatT, sp=.2;
    if(n===0){ strings(r,t,sp*16.5,.075,520,.5); strings(r+7,t,sp*16.5,.045,700,.7); strings(r+12+(r===38||r===33?3:4),t,sp*16.5,.03,1100,1); if(fight) strings(r+24,t,sp*12,.028,1500,.9); }
    if(fight&&n%2===0) strings(r+12+RIFF[n/2],t,.19,.075,1500,.012); if(boss&&n%2) strings(r+12,t,.13,.05,1200,.01);
    if(fight){ if([0,6,10].includes(n)) taiko(t,n?.55:.85); if([13,14,15].includes(n)&&beatN%32>16) taiko(t,.35,1.35); if(boss&&n%4===2) taiko(t,.6,.8); } else if(n===0) taiko(t,.3,.8);
    beatT+=sp; beatN++; }
}
