/* ☁️ LQE · Avance en la nube (Gimnasio · Taller · Acelerador · Language Quest)
   Lo cargan index.html y cada herramienta ANTES de leer su avance.
   · El avance se sigue guardando en el aparato (funciona sin internet) y además en Firebase, en /avance/<CÓDIGO__nombre>/<herramienta>
     = {d: avance en texto JSON, t: fecha}. El Gimnasio usa su nodo de siempre: /gym/historial/<CÓDIGO__nombre>/maquinas.
   · Antes de subir se baja lo que hay y se UNEN los dos: nunca se reemplaza un avance por uno menor.
   · Reiniciar a propósito sí cuenta: el reinicio más reciente manda (campo «r»).
   · Del Language Quest NO se sube el registro del hotel (apellido, ciudad, edad…) ni el nombre: se quedan en el aparato.
   · Si otro alumno entra en el mismo aparato, cada quien conserva lo suyo.
   · La vista previa del maestro no sube ni baja nada. */
(function(){
  if(window.LQENube) return;
  const FB='https://lqe---chat-default-rtdb.firebaseio.com', ST='lqe_nube', CADA=15000;
  const lee=k=>{ try{ return JSON.parse(localStorage.getItem(k)||'null'); }catch(e){ return null; } };
  const pon=(k,v)=>{ try{ localStorage.setItem(k,JSON.stringify(v)); return true; }catch(e){ return false; } };
  const maestro=()=>{ try{ return localStorage.getItem('lqe_teacher_preview')==='1'||!!localStorage.getItem('lqe_admin_auth'); }catch(e){ return true; } };
  /* misma clave que el portal: CÓDIGO__nombre */
  function clave(){ const a=lee('lqe_access_token'), p=lee('lqe_progress'); if(!a||!a.code||!p||!p.name) return null;
    const s=String(p.name).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-+|-+$/g,'').toLowerCase().slice(0,40);
    return s?String(a.code).toUpperCase().replace(/[.#$\[\]\/]/g,'-')+'__'+s:null; }
  const ob=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{}, ar=x=>Array.isArray(x)?x:[], une=(a,b)=>[...new Set(ar(a).concat(ar(b)))], num=x=>+x||0;
  const mayor=(a,b)=>a==null?(b==null?null:b):b==null?a:Math.max(a,b);
  const cada=(a,b,f)=>{ const o={}; a=ob(a); b=ob(b); Object.keys(Object.assign({},a,b)).forEach(k=>{ o[k]=a[k]==null?b[k]:b[k]==null?a[k]:f(a[k],b[k]); }); return o; };
  /* ── cómo se une cada avance ── */
  function uneGym(a,b){ return cada(a,b,(x,y)=>num(y.n)>num(x.n)||(num(y.n)===num(x.n)&&num(y.t)>num(x.t))?y:x); }
  function uneTaller(a,b){ if(num(a.r)!==num(b.r)) return num(a.r)>num(b.r)?a:b;
    const o=Object.assign({},b,a,{passed:une(a.passed,b.passed), steps:cada(a.steps,b.steps,(x,y)=>[0,1,2,3].map(i=>!!(ar(x)[i]||ar(y)[i]))), best:cada(a.best,b.best,Math.max), last:cada(b.last,a.last,(x,y)=>y), vez:cada(a.vez,b.vez,Math.max),
      irr:cada(a.irr,b.irr,(x,y)=>({best:Math.max(num(x.best),num(y.best)), ok:!!(x.ok||y.ok), n:Math.max(num(x.n),num(y.n)), last:num(y.n)>num(x.n)?y.last:x.last}))}); return o; }
  function uneAcel(a,b){ return Object.assign({},b,a,{
      fam:cada(a.fam,b.fam,(x,y)=>({seen:une(x.seen,y.seen), prac:mayor(x.prac,y.prac), rev:mayor(x.rev,y.rev)})), best:cada(a.best,b.best,Math.max),
      w:cada(a.w,b.w,(x,y)=>{ const z=Object.assign({},num(y.last)>num(x.last)?y:x), m=[x.mem,y.mem].filter(Boolean); z.miss=Math.max(num(x.miss),num(y.miss)); if(m.length) z.mem=Math.min(...m); return z; })}); }
  /* Language Quest: una partida no se puede mezclar por partes, así que se queda la más adelantada (misiones → sellos → pasos → monedas) */
  const QM=['m0','m1','m2','m3','m4','m5','m6','m7','m8'], hechas=s=>QM.filter(k=>s&&s[k]).length;
  function pasos(s){ let n=0; Object.keys(s||{}).forEach(k=>{ if(['coins','owned','badges','chests','r','mx'].includes(k)) return; const v=s[k]; if(Array.isArray(v)) n+=v.length; else if(v===true) n++; else if(['mesa','hay','cocina','fiesta','tajinGo','ritual','vaiIntro','vaiGame'].includes(k)) n+=num(v); else if(k==='tjs') Object.values(ob(v)).forEach(x=>n+=num(x)); }); return n; }
  const rango=s=>[hechas(s),ar(s.chests).length,pasos(s),num(s.coins)];
  function uneQuest(a,b){ const ra=num(a.r), rb=num(b.r); let g=a, z=b;
    if(ra!==rb){ if(rb>ra){ g=b; z=a; } } else { const x=rango(a), y=rango(b), i=[0,1,2,3].find(q=>x[q]!==y[q]); if(i!=null&&y[i]>x[i]){ g=b; z=a; } }
    return Object.assign({},g,{owned:une(g.owned,z.owned), badges:une(g.badges,z.badges), mx:Math.max(num(a.mx),num(b.mx),hechas(a),hechas(b))}); }
  const soloAparato=['ficha','name','free'];   // esto nunca sale del aparato
  const H={
    gym:   {ls:'lqe_gym_hist', une:uneGym, hay:d=>Object.keys(ob(d)).length>0},
    taller:{ls:'lqe_taller_v2', une:uneTaller, hay:d=>!!(num(d.r)||ar(d.passed).length||Object.values(ob(d.steps)).some(x=>ar(x).some(Boolean))||Object.keys(ob(d.best)).length||Object.keys(ob(d.irr)).length)},
    acel:  {ls:'lqe_vocab_v3', une:uneAcel, hay:d=>Object.keys(ob(d.w)).length>0||Object.values(ob(d.fam)).some(f=>f&&(ar(f.seen).length||f.prac!=null||f.rev!=null))},
    quest: {ls:'plaza_lqe_v1', une:uneQuest, hay:d=>!!(num(d.r)||num(d.mx)||d.look||hechas(d)||pasos(d)>0)}
  };
  const paraNube=(h,d)=>{ if(h!=='quest') return d; const o=Object.assign({},d,{mx:Math.max(num(d.mx),hechas(d))}); soloAparato.forEach(k=>delete o[k]); return o; };
  const paraAparato=(h,d,local)=>{ if(h!=='quest') return d; const o=Object.assign({},d); soloAparato.forEach(k=>{ if(local&&local[k]!==undefined) o[k]=local[k]; else delete o[k]; }); return o; };
  const orden=x=>x&&typeof x==='object'?Array.isArray(x)?x.map(orden):Object.keys(x).sort().reduce((o,k)=>{ if(x[k]!==undefined) o[k]=orden(x[k]); return o; },{}):x, igual=(a,b)=>JSON.stringify(orden(a))===JSON.stringify(orden(b));
  /* ── estado: {k: de quién es el avance de este aparato, p:{herramienta: marca = falta subir}} ── */
  const est=()=>{ const s=ob(lee(ST)); s.p=ob(s.p); return s; };
  const DUENO=Object.values(H).map(x=>x.ls).concat('lqe_mt'), quien=k=>String(k||'').split('__').slice(1).join('__');
  /* ¿entró otro alumno en este aparato? Se aparta lo del anterior y se pone lo del nuevo. Un código nuevo con el mismo nombre es la misma persona. */
  function dueno(){ const k=clave(); if(!k||maestro()) return k; const s=est(); if(s.k===k) return k;
    if(s.k&&quien(s.k)!==quien(k)) DUENO.forEach(l=>{ try{ const v=localStorage.getItem(l), mio=localStorage.getItem(l+'@'+quien(k)); if(v!=null) localStorage.setItem(l+'@'+quien(s.k),v); if(mio!=null){ localStorage.setItem(l,mio); localStorage.removeItem(l+'@'+quien(k)); } else localStorage.removeItem(l); }catch(e){} });
    pon(ST,{k,p:Object.keys(H).reduce((o,h)=>(o[h]=1,o),{})}); return k; }
  const url=(h,k,que)=>h==='gym'?`${FB}/gym/historial/${encodeURIComponent(k)}/${que==='t'?'act':'maquinas'}.json`:`${FB}/avance/${encodeURIComponent(k)}/${h}${que==='t'?'/t':''}.json`;
  async function baja(h,k){ const r=await fetch(url(h,k,'d')); if(!r.ok) throw r.status; let v=await r.json(); if(v&&v.error) throw 401; if(h==='gym') return {d:v||null}; if(!v||!v.d) return {d:null,t:v&&v.t||0}; return {d:JSON.parse(v.d),t:v.t}; }
  async function sube(h,k,d,kl){ const cu=h==='gym'?{nombre:(lee('lqe_progress')||{}).name||'',maquinas:d,act:{'.sv':'timestamp'}}:{d:JSON.stringify(d),t:{'.sv':'timestamp'}};
    const r=await fetch(h==='gym'?`${FB}/gym/historial/${encodeURIComponent(k)}.json`:url(h,k,'d'),{method:h==='gym'?'PATCH':'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(cu),keepalive:!!kl}); if(!r.ok) throw r.status; const v=await r.json(); return v&&(h==='gym'?v.act:v.t)||0; }
  const usa={}, corre={}, cerrado={}, listo={}, ver={};   // ver = versión de la nube que ya se unió EN ESTA PÁGINA (el portal y la herramienta pueden estar abiertos a la vez)
  /* baja → une → guarda aquí → sube si aquí había algo más */
  async function sinc(h){
    const k=dueno(); if(!k||maestro()||cerrado[h]) return false; if(corre[h]) return corre[h];
    return corre[h]=(async()=>{ const A=H[h]; try{
      let nube=null, t=0;
      if(listo[h]===k&&ver[h]){ const r=await fetch(url(h,k,'t')); if(!r.ok) throw r.status; t=await r.json(); }
      const nada=listo[h]===k&&ver[h]&&t===ver[h]; if(!nada){ const b=await baja(h,k); nube=b.d; t=b.t||0; }
      if(clave()!==k) return false;
      const falta=est().p[h];   // si cambia algo mientras se sube, la marca será otra y se sube después
      const local=lee(A.ls); let fin=paraNube(h,ob(local)), cambio=false;
      if(nube){ const u=paraNube(h,A.une(fin,nube)); if(!igual(u,fin)){ cambio=true; const v=paraAparato(h,u,local); if(!usa[h]||usa[h](v)!==false) pon(A.ls,v); } fin=u; }
      if(A.hay(fin)&&(nada?falta:!nube||!igual(fin,nube))) t=await sube(h,k,fin);
      ver[h]=t||0; listo[h]=k; const s=est(); if(s.p[h]&&s.p[h]===falta){ delete s.p[h]; pon(ST,s); }
      if(cambio) try{ window.dispatchEvent(new CustomEvent('lqe-nube',{detail:h})); }catch(e){}
      return true;
    }catch(e){ if(e===401||e===403) cerrado[h]=1;   /* faltan publicar las reglas: se intenta la próxima vez que abra el portal */ return false; } finally{ corre[h]=null; } })();
  }
  const mias=()=>Object.keys(usa).length?Object.keys(usa):Object.keys(H);
  function marca(h){ if(maestro()) return; const s=est(); s.p[h]=Date.now()+Math.random(); pon(ST,s); }
  function pendientes(){ if(maestro()||!clave()) return; dueno(); const s=est(); mias().forEach(h=>{ if(s.p[h]) sinc(h); }); }
  /* al salir no hay tiempo de bajar y unir: solo se sube si ya se había unido en esta visita y nadie más ha subido (si no, queda pendiente) */
  function alSalir(){ if(maestro()) return; const k=clave(), s=est(); if(!k||s.k!==k) return; mias().forEach(h=>{ if(s.p[h]&&listo[h]===k&&!corre[h]) sinc(h); }); }
  dueno();
  window.LQENube={ usa:(h,f)=>{ usa[h]=f||(()=>true); return sinc(h); }, marca, sinc, todo:()=>{ dueno(); return Promise.all(Object.keys(H).map(sinc)); }, clave, maestro, _une:{uneGym,uneTaller,uneAcel,uneQuest}, hechas };
  setInterval(pendientes,CADA);
  /* en el portal: al entrar (o al cambiar de alumno) se une todo */
  let ult=null; setInterval(()=>{ if(Object.keys(usa).length) return; const k=clave(); if(k&&k!==ult){ ult=k; window.LQENube.todo(); } },1200);
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) alSalir(); }); window.addEventListener('pagehide',alSalir); window.addEventListener('online',pendientes);
})();
