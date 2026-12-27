// Home-screen app: keeps the whole game on the device and says when it is safe to go offline.
(()=>{
  const line=document.createElement('div'); line.id='off'; line.setAttribute('role','status'); document.getElementById('hNav').after(line);
  const homeApp=navigator.standalone===true||matchMedia('(display-mode:standalone)').matches, phoneTab=navigator.standalone===false;
  const say=t=>{ line.textContent=t; };
  function install(){ const b=document.createElement('button'), s=document.createElement('section'); b.textContent='להתקנה על מסך הבית'; line.replaceChildren(b); s.className='sheet'; s.hidden=true; s.setAttribute('role','dialog'); s.setAttribute('aria-modal','true'); s.setAttribute('aria-label','התקנה על מסך הבית');
    s.innerHTML='<div><header><h2>התקנה על מסך הבית</h2><button class="ic" data-x aria-label="סגירה"><svg viewBox="0 0 24 24"><path stroke="#fff" stroke-width="3.500" stroke-linecap="round" d="m5 5 14 14M19 5 5 19"/></svg></button></header><ul><li>1. בספארי לוחצים על כפתור השיתוף. אם הוא לא מופיע, הוא נמצא בתפריט שלוש הנקודות.</li><li>2. בוחרים ״הוספה למסך הבית״.</li><li>3. פותחים את המשחק מהאייקון החדש ומחכים להודעה ״מוכן למשחק בלי רשת״.</li></ul></div>';
    document.body.append(s); b.onclick=()=>{ s.hidden=false; s.querySelector('[data-x]').focus({preventScroll:true}); }; s.onclick=e=>{ if(e.target===s||e.target.closest('[data-x]')) s.hidden=true; }; addEventListener('keydown',e=>{ if(e.key==='Escape') s.hidden=true; }); }
  const ready=()=>phoneTab?install():say('✓ מוכן למשחק בלי רשת');
  if(!('serviceWorker' in navigator)){ if(phoneTab) install(); return; }
  if(phoneTab) install(); else say(navigator.serviceWorker.controller?'✓ מוכן למשחק בלי רשת':'מוריד את המשחק לטלפון…');
  if(homeApp) navigator.storage?.persist?.().catch(()=>{});
  // A newer version that finished downloading last time takes over now, while the menu is still up.
  let swap=false; navigator.serviceWorker.addEventListener('controllerchange',()=>{ if(swap&&document.body.classList.contains('home')) location.reload(); });
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{ if(r.waiting&&navigator.serviceWorker.controller){ swap=true; r.waiting.postMessage('take-over'); }
    return navigator.serviceWorker.ready; }).then(ready).catch(()=>{ if(!phoneTab&&!navigator.serviceWorker.controller) say('השמירה בטלפון לא הצליחה. פתחו שוב עם אינטרנט.'); });
})();
