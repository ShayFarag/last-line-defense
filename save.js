// Moves progress between two copies of the game as a line of text. Runs before start, so nothing here touches the board.
(()=>{
  const PRE='island-td-', TAG='KAV1.', el=(t,c,x)=>{ const e=document.createElement(t); if(c) e.className=c; if(x) e.textContent=x; return e; };
  const pack=()=>{ const o={}; for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); if(k.startsWith(PRE)) o[k]=localStorage.getItem(k); } return TAG+btoa(encodeURIComponent(JSON.stringify(o))); };
  const open=s=>{ try{ s=s.replace(/\s+/g,''); if(!s.startsWith(TAG)||s.length>2e5) return null; const o=JSON.parse(decodeURIComponent(atob(s.slice(TAG.length)))), out={}; if(!o||typeof o!=='object') return null;
    for(const k in o){ if(!/^island-td-[a-z-]{1,40}$/.test(k)||typeof o[k]!=='string'||/[<>]/.test(o[k])) return null; JSON.parse(o[k]); out[k]=o[k]; } return Object.keys(out).length?out:null; }catch(e){ return null; } };
  const box=el('div','sav'), msg=el('p'), ta=el('textarea'), out=el('button','cta','העתקת קוד השמירה'); msg.setAttribute('role','status'); ta.dir='ltr'; ta.spellcheck=false; ta.setAttribute('autocapitalize','off');
  box.append(el('h3','','העברת ההתקדמות'),el('p','',window.APP?'במשחק הישן לוחצים על ״העתקת קוד השמירה״, ואז מדביקים את הקוד כאן.':'מעתיקים את הקוד ומדביקים אותו באותו מקום באפליקציה שעל מסך הבית.'));
  out.onclick=async()=>{ let c; try{ c=pack(); }catch(e){ msg.textContent='השמירה לא זמינה בדפדפן הזה.'; return; } ta.hidden=false; ta.value=c; ta.focus(); ta.select(); ta.setSelectionRange(0,c.length); let ok=false; try{ await navigator.clipboard.writeText(c); ok=true; }catch(e){ try{ ok=document.execCommand('copy'); }catch(_){} } msg.textContent=ok?'הקוד הועתק.':'סמנו את כל הקוד והעתיקו אותו.'; };
  if(window.APP){ const go=el('button','cta','טעינת הקוד'); ta.placeholder='KAV1…'; ta.setAttribute('aria-label','קוד שמירה'); let sure='';
    go.onclick=()=>{ const o=open(ta.value); if(!o){ sure=''; msg.textContent='הקוד לא שלם או לא תקין. העתיקו אותו שוב מהמשחק הישן.'; return; }
      if(sure!==ta.value){ sure=ta.value; msg.textContent='הטעינה תחליף את ההתקדמות שיש כאן.'; go.textContent='להחליף ולטעון'; return; }
      try{ const old=[]; for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); if(k.startsWith(PRE)) old.push(k); } old.forEach(k=>localStorage.removeItem(k)); for(const k in o) localStorage.setItem(k,o[k]); location.reload(); }catch(e){ msg.textContent='הדפדפן לא הצליח לשמור. נסו שוב.'; } };
    ta.oninput=()=>{ sure=''; go.textContent='טעינת הקוד'; msg.textContent=''; }; out.className='cta alt'; box.append(ta,go,out,msg);
  } else { ta.hidden=true; ta.readOnly=true; ta.setAttribute('aria-label','קוד השמירה'); box.append(out,ta,msg); }
  document.querySelector('#how>div').append(box);
})();
