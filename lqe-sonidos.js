/* 🔊 LQE · Sonidos e intros de las apps (portal, Gimnasio, Taller, Acelerador, Máquina del tiempo, Juegos y Worksheets)
   Todo se genera aquí mismo, sin archivos de audio. Cada página dice su estilo: <script src="lqe-sonidos.js" data-tema="gym"></script>
   · LQESon.fx('ok')          → ok · no · casi · click · nav · abre · cierra · serie · fin (cada app los toca a su manera)
   · LQESon.intro('gym',fin)  → intro corto (se salta con un toque). Sin animaciones si el aparato pide menos movimiento.
   · Botón de silencio: cualquier elemento con data-lqe-son. Se recuerda en este aparato («lqe_sonido») y vale para todas las apps.
   · Los botones suenan solos. En las clases, el acierto y el error se detectan por el color que pone cada ejercicio (data-vigila="#app").
   · Si una animación ya trae su propio sonido, el de aquí se calla: nunca suenan dos a la vez. */
(function(){
  if(window.LQESon) return;
  const YO=document.currentScript, LS='lqe_sonido', TEMA=(YO&&YO.dataset.tema)||'portal', VIGILA=YO&&YO.dataset.vigila;
  const on=()=>{ try{ return localStorage.getItem(LS)!=='0'; }catch(e){ return true; } };
  const quieto=()=>{ try{ return matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){ return false; } };
  const ya=()=>performance.now();
  const api={};   // api.oido(f,tema): aviso para pruebas
  let C=null, M=null, propio=false, ajeno=-1e9, ultimo=-1e9, gesto=-1e9;

  /* ── audio ── */
  function salida(c){ const g=c.createGain(), k=c.createDynamicsCompressor(); g.gain.value=.85; k.threshold.value=-14; k.ratio.value=5; k.attack.value=.003; k.release.value=.18; g.connect(k); k.connect(c.destination); return g; }
  function ctx(){ if(!on()) return null; try{ if(!C){ C=new (window.AudioContext||window.webkitAudioContext)(); M=salida(C); } if(C.state!=='running') C.resume(); }catch(e){ return null; } return C; }
  /* los sonidos que ya existían: se anota cuándo sonaron (para no encimarse) y respetan el botón de silencio */
  [window.AudioScheduledSourceNode,window.AudioBufferSourceNode].forEach(K=>{ const p=K&&K.prototype; if(!p||!Object.prototype.hasOwnProperty.call(p,'start')) return; const de=p.start;
    p.start=function(){ if(!propio){ if(this.context instanceof (window.OfflineAudioContext||function(){})) return de.apply(this,arguments); ajeno=ya(); if(!on()) try{ this.disconnect(); }catch(e){} } return de.apply(this,arguments); }; });

  /* instrumentos: t = segundos desde «ahora» */
  function kit(c,m,t0){
    const env=(g,t,d,v,a)=>{ g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(Math.max(.0002,v),t+(a||.005)); g.gain.exponentialRampToValueAtTime(.0001,t+d); };
    const o=(ty,f,t,d,v,x)=>{ x=x||{}; const T=t0+t, s=c.createOscillator(), g=c.createGain(); s.type=ty; s.frequency.setValueAtTime(f,T); if(x.a) s.frequency.exponentialRampToValueAtTime(x.a,T+(x.en||d)); env(g,T,d,v,x.atk);
      let n=s; if(x.lp){ const q=c.createBiquadFilter(); q.type='lowpass'; q.frequency.value=x.lp; s.connect(q); n=q; }
      if(x.vib){ const l=c.createOscillator(), lg=c.createGain(); l.frequency.value=x.vib; lg.gain.value=f*(x.vm||.12); l.connect(lg); lg.connect(s.frequency); l.start(T); l.stop(T+d+.05); }
      n.connect(g); g.connect(m); s.start(T); s.stop(T+d+.05); };
    const r=(t,d,v,ty,f0,f1,x)=>{ x=x||{}; const T=t0+t, L=Math.max(1,Math.floor(c.sampleRate*(d+.02))), b=c.createBuffer(1,L,c.sampleRate), z=b.getChannelData(0); for(let i=0;i<L;i++) z[i]=Math.random()*2-1;
      const s=c.createBufferSource(), q=c.createBiquadFilter(), g=c.createGain(); s.buffer=b; q.type=ty; q.Q.value=x.q||.8; q.frequency.setValueAtTime(f0,T); q.frequency.exponentialRampToValueAtTime(f1||f0,T+d); env(g,T,d,v,x.atk); s.connect(q); q.connect(g); g.connect(m); s.start(T); };
    const K={o,r,
      mar:(f,t,v)=>{ o('sine',f,t,.42,v||.2); o('sine',f*4,t,.07,(v||.2)*.3); },                                                        // marimba
      met:(f,t,v,d)=>{ [[1,1],[2.76,.55],[5.4,.3],[8.93,.14]].forEach(([k,w])=>o('sine',f*k,t,(d||.5)/Math.sqrt(k),v*w,{atk:.002})); r(t,.03,v*.7,'highpass',3500); },   // disco de metal
      cam:(f,t,v,d)=>{ [[1,1],[2,.4],[3.01,.2],[4.2,.1]].forEach(([k,w])=>o('sine',f*k,t,(d||1.3)/Math.sqrt(k),v*w)); },                   // campana
      bom:(t,v,f)=>{ o('sine',f||130,t,.34,v,{a:42,en:.16}); },                                                                           // golpe grave
      pop:(f,t,v)=>o('sine',f,t,.1,v||.2,{a:f*1.9,en:.06}),
      chas:(t,v)=>{ r(t,.05,v||.3,'highpass',2600,5200); o('sine',900,t,.07,(v||.3)*.6,{a:260}); },                                        // guante que truena
      tic:(t,v,b)=>{ r(t,.018,v||.2,'highpass',b?2600:4200); o('sine',b?1500:2300,t,.03,(v||.2)*.5); },
      bit:(f,t,d,v,a)=>o('square',f,t,d,v||.06,{a,lp:5200}) };                                                                             // consola antigua
    return K; }
  const F={
    portal:{ click:k=>{ k.o('triangle',640,0,.055,.13,{a:430}); }, nav:k=>{ k.r(0,.15,.05,'bandpass',500,2200); k.o('sine',494,0,.11,.09,{a:660}); }, abre:k=>{ k.r(0,.26,.07,'bandpass',400,2800); k.mar(523,.05,.12); k.mar(784,.14,.13); },
      cierra:k=>{ k.r(0,.2,.06,'bandpass',2400,450); k.o('sine',587,0,.17,.11,{a:330}); }, ok:k=>{ k.mar(784,0,.2); k.mar(1175,.09,.2); }, casi:k=>{ k.mar(587,0,.16); k.mar(587,.13,.12); }, no:k=>{ k.o('triangle',247,0,.17,.17); k.o('triangle',196,.13,.27,.17); },
      serie:k=>[523,659,784].forEach((f,i)=>k.mar(f,i*.09,.18)), fin:k=>[523,659,784,1047,1319].forEach((f,i)=>k.mar(f,i*.1,.2)) },
    gym:{ click:k=>k.met(1150,0,.045,.12), nav:k=>k.met(900,0,.05,.16), abre:k=>k.met(620,0,.1,.4), cierra:k=>{ k.r(0,.09,.26,'lowpass',900,240); k.met(210,.02,.12,.3); k.met(520,.1,.06,.2); },
      ok:k=>{ k.met(520,0,.13,.4); k.met(780,.1,.15,.6); }, casi:k=>k.met(420,0,.11,.3), no:k=>{ k.bom(0,.55,120); k.r(0,.1,.2,'lowpass',700,150); k.met(165,.01,.09,.22); k.bom(.16,.22,90); },
      serie:k=>[0,.24].forEach(t=>k.met(1046,t,.16,1.1)), fin:k=>{ [0,.24,.48].forEach(t=>k.met(1046,t,.17,1.4)); [392,523,659].forEach(f=>k.o('sawtooth',f,.72,.75,.07,{lp:1900,atk:.03})); k.r(.62,1.3,.09,'bandpass',900,1300,{atk:.4}); } },
    taller:{ click:k=>k.pop(520,0,.12), nav:k=>k.pop(400,0,.13), abre:k=>k.pop(360,0,.2), cierra:k=>{ k.o('sine',620,0,.16,.16,{a:210}); k.chas(.13,.22); }, pon:k=>{ k.pop(440,0,.16); k.r(0,.03,.1,'highpass',3000); },
      ok:k=>{ k.pop(430,0,.17); k.mar(880,.07,.18); k.mar(1319,.15,.18); }, casi:k=>{ k.pop(380,0,.16); k.pop(380,.12,.12); }, no:k=>k.o('sine',270,0,.42,.26,{a:105,vib:17,vm:.1}),
      serie:k=>{ k.chas(0,.25); [659,784,988].forEach((f,i)=>k.mar(f,.08+i*.09,.18)); }, fin:k=>{ [523,659,784,1047,1319].forEach((f,i)=>k.mar(f,i*.1,.19)); k.chas(.52,.3); } },
    acel:{ click:k=>k.o('sine',1350,0,.05,.09,{a:1900}), nav:k=>k.o('sine',760,0,.1,.09,{a:1250}), abre:k=>k.o('triangle',330,0,.26,.13,{a:990}), cierra:k=>{ k.o('triangle',990,0,.28,.13,{a:260}); k.r(.05,.24,.06,'lowpass',1400,200); },
      ok:k=>[[0,.15],[.13,.07],[.26,.03]].forEach(([t,v])=>{ k.o('triangle',880,t,.09,v,{a:1320}); k.o('triangle',1760,t+.07,.14,v); }), casi:k=>k.o('triangle',700,0,.2,.13,{a:760}), no:k=>k.o('sawtooth',420,0,.36,.11,{a:105,lp:1300}),
      serie:k=>[659,988,1319].forEach((f,i)=>k.o('triangle',f,i*.08,.24,.13)), fin:k=>{ k.r(0,1.7,.17,'lowpass',160,1700,{atk:.5}); k.o('sine',52,0,1.6,.13,{a:190,atk:.3}); [523,659,784,1047,1568].forEach((f,i)=>k.o('triangle',f,.35+i*.12,.4,.13)); } },
    mt:{ click:k=>k.tic(0,.2), nav:k=>{ k.tic(0,.18); k.tic(.1,.16,1); }, abre:k=>{ k.tic(0,.2); k.cam(784,.05,.09,.8); }, cierra:k=>{ k.o('sine',700,0,.3,.11,{a:230}); k.tic(.06,.16); k.tic(.17,.14,1); },
      ok:k=>{ k.tic(0,.18); k.cam(880,.03,.12,.9); k.cam(1319,.14,.11,1.1); }, casi:k=>{ k.tic(0,.18); k.cam(659,.03,.1,.6); }, no:k=>{ [0,.09,.2,.34].forEach((t,i)=>k.tic(t,.17,i%2)); k.o('triangle',440,0,.42,.13,{a:150}); },
      serie:k=>[784,1175].forEach((f,i)=>k.cam(f,i*.16,.13,1)), fin:k=>[659,523,587,392].forEach((f,i)=>k.cam(f,i*.3,.15,1.5)) },
    juegos:{ click:k=>k.bit(880,0,.05,.05), nav:k=>{ k.bit(660,0,.05,.05); k.bit(880,.05,.06,.05); }, abre:k=>[523,784].forEach((f,i)=>k.bit(f,i*.06,.08,.05)), cierra:k=>[784,587,392].forEach((f,i)=>k.bit(f,i*.06,.08,.05)),
      ok:k=>{ k.bit(988,0,.08,.06); k.bit(1319,.08,.26,.06); }, casi:k=>k.bit(660,0,.12,.05), no:k=>{ k.bit(220,0,.12,.07); k.bit(165,.13,.22,.07); }, serie:k=>[659,784,1047].forEach((f,i)=>k.bit(f,i*.08,.12,.06)), fin:k=>[523,659,784,1047,784,1047].forEach((f,i)=>k.bit(f,i*.1,.16,.06)) } };
  /* sonido de cada intro (dura lo mismo que su animación) */
  const FI={
    gym:k=>{ k.met(330,.3,.16,.4); k.met(415,.58,.17,.4); k.met(523,.86,.18,.5); k.r(1.12,.34,.16,'bandpass',300,2200,{atk:.2}); k.bom(1.42,.6); k.met(1046,1.44,.17,1.3); },
    taller:k=>{ [392,440,523,587,659].forEach((f,i)=>k.pop(f,.2+i*.17,.22)); k.r(1.08,.24,.1,'bandpass',500,2600,{atk:.15}); k.chas(1.32,.45); [1047,1319,1568].forEach((f,i)=>k.mar(f,1.4+i*.07,.15)); },
    acel:k=>{ [.1,.46,.82].forEach(t=>k.o('triangle',660,t,.16,.16)); k.o('triangle',1320,1.18,.4,.16); k.r(1.14,1.2,.3,'lowpass',180,2200,{atk:.25}); k.o('sine',55,1.14,1.1,.2,{a:240,atk:.12}); },
    mt:k=>{ [0,.26,.48,.66,.81,.93,1.03,1.12,1.2,1.27].forEach((t,i)=>k.tic(.08+t,.24,i%2)); k.r(.85,.85,.24,'bandpass',260,3600,{atk:.6}); k.o('sine',160,.85,.82,.16,{a:920,atk:.5}); k.cam(784,1.66,.2,1.4); k.cam(1175,1.7,.12,1.4); },
    juegos:k=>{ [440,554,440,659,440].forEach((f,i)=>k.bit(f,.2+i*.2,.09,.06)); k.r(1.22,.16,.12,'bandpass',900,4200); [659,784,1047,1319].forEach((f,i)=>k.bit(f,1.36+i*.09,.16,.06)); } };
  /* volumen medido de cada sonido, para que todos se oigan parejos (los clics, bajitos; aciertos y errores, claros) */
  const G={portal:{click:3.8,nav:3.5,abre:.9,cierra:3.7,no:1.3,fin:1.2},gym:{click:4.5,nav:4.4,abre:2.2,cierra:1.6,ok:1.1,casi:2.6,no:.8,fin:.8},taller:{click:2.3,nav:2.6,abre:3,cierra:1.2,pon:2.8,casi:1.9,no:1.3,fin:1.2},
    acel:{click:4.5,nav:3.7,abre:2.8,cierra:2.7,ok:2.7,casi:3.8,no:4.4,serie:2.2},mt:{click:3,nav:1.9,abre:1.2,cierra:2,ok:1.2,casi:1.4,no:1.8},juegos:{click:4.8,nav:2.4,abre:3.3,cierra:2.8,ok:2.3,casi:6,no:1.7,serie:3.1,fin:3.3},intro:{gym:.6,taller:.85,acel:.9,mt:.8,juegos:3.2}};
  function toca(fn,v){ const c=ctx(); if(!c||!fn) return; propio=true; try{ const g=c.createGain(); g.gain.value=v||1; g.connect(M); fn(kit(c,g,c.currentTime+.012)); }catch(e){} propio=false; }
  /* f = nombre del sonido · tema = otra app (si no, la de esta página) */
  function fx(f,tema){ ultimo=ya(); let t=tema||TEMA; if(!F[t]||!F[t][f]) t='portal'; if(api.oido) api.oido(f,t); toca(F[t][f],G[t][f]); }

  /* ── botones: suenan solos. Espera un instante por si el toque fue una respuesta (entonces suena el acierto o el error) ── */
  const CIERRA=/^(✕|×|✖|cerrar|salir|close|saltar|ahora no)$/i, sel='button,a[href],summary,select,label,[role="button"],[role="tab"],input[type="checkbox"],input[type="radio"],[data-go]';
  function suave(f,ms){ const t=ya(); setTimeout(()=>{ if(ultimo<t-1&&ajeno<t-30) fx(f); },ms); }
  ['pointerdown','pointerup','touchend','keydown','drop','change'].forEach(e=>addEventListener(e,()=>{ gesto=ya(); if(C&&C.state!=='running'&&on()) C.resume(); },{capture:true,passive:true}));
  addEventListener('click',e=>{ if(!e.isTrusted&&!window.__sonPrueba) return; gesto=ya(); const z=e.target; if(!z||!z.closest) return; let b=z.closest(sel); if(!b) try{ if(getComputedStyle(z).cursor==="pointer") b=z; }catch(x){} if(!b||b.disabled||b.closest('[data-sin-son]')) return;
    if(b.hasAttribute('data-lqe-son')) return; if(b.tagName==='LABEL'&&b.control&&b.control!==e.target) return;   // el control de la etiqueta manda su propio clic
    const x=(b.getAttribute('aria-label')||b.textContent||'').trim(), at=/(^|[\s-])(x|close|cerrar)([\s-]|$)/.test(b.className&&b.className.baseVal===undefined?b.className:'');
    suave(CIERRA.test(x)||/^(cerrar|salir)/i.test(b.getAttribute('aria-label')||'')||/^← /.test(x)||(at&&x.length<3)?'cierra':b.tagName==='A'||b.getAttribute('role')==='tab'?'nav':'click',35); },true);

  /* ── aciertos y errores de las clases: se notan por la clase que pone cada ejercicio justo después del toque ── */
  const SI=/(^|-)(ok|good|correct|correcto|bien)$|^(right|matched|hit|glued|acierto)$/, NO=/(^|-)(no|bad|wrong|err|mal|incorrect|incorrecto)$|^(error|shake|miss)$/, CASI=/^(near|casi)$/,
    TSI=/^\s*(✅|✔|¡?Correct|¡Perfect|¡Exact|¡Muy bien)/, TNO=/^\s*(❌|✖|✗|Todavía no|Inténtalo)/, TCA=/^\s*¡?Casi/, FB=/(^|[\s-])(fb|kfb|feedback|msg)([\s-]|$)/;
  function vigila(raiz){ let pend='', tm=0, res=-1e9; const pes={ok:1,casi:2,no:3};
    const suma=q=>{ if(!pend||pes[q]>pes[pend]) pend=q; if(!tm) tm=setTimeout(()=>{ const f=pend; pend=''; tm=0; if(ajeno<ya()-120&&res<ya()-90){ fx(f); res=ya(); } },12); };
    const mira=(antes,el)=>{ const a=new Set((antes||'').split(/\s+/)); let q=''; el.classList.forEach(c=>{ if(a.has(c)) return; if(NO.test(c)) q='no'; else if(CASI.test(c)&&q!=='no') q='casi'; else if(SI.test(c)&&!q) q='ok'; }); if(q) suma(q); };
    new MutationObserver(L=>{ if(ya()-gesto>1100||!on()) return;
      for(const m of L){ if(m.target.closest&&m.target.closest('[data-sin-son],[data-mt-body],.afx-pg')) continue;
        if(m.type==='attributes'){ if(m.target.className!==m.oldValue&&m.target.classList) mira(m.oldValue,m.target); }
        else if(m.addedNodes.length<4) m.addedNodes.forEach(n=>{ if(n.nodeType===3){ const t=n.data; if(TNO.test(t)) suma('no'); else if(TSI.test(t)) suma('ok'); else if(TCA.test(t)) suma('casi'); } else if(n.nodeType===1&&typeof n.className==='string'&&FB.test(n.className)) mira('',n); }); }
    }).observe(raiz,{subtree:true,childList:true,attributes:true,attributeFilter:['class'],attributeOldValue:true}); }

  /* ── botón de silencio ── */
  /* el dibujo lo pone el CSS según <html data-son>: así también sale bien en lo que se vuelve a pintar */
  { const st=document.createElement('style'); st.textContent='[data-lqe-son]::before{content:"🔊"}html[data-son="0"] [data-lqe-son]::before{content:"🔇"}'; document.head.appendChild(st); }
  function pinta(){ document.documentElement.dataset.son=on()?'1':'0'; }
  function pon(s){ try{ localStorage.setItem(LS,s?'1':'0'); }catch(e){} if(!s&&C){ try{ C.close(); }catch(e){} C=M=null; } pinta(); if(s) fx('ok'); dispatchEvent(new CustomEvent('lqe-son',{detail:s})); }
  addEventListener('click',e=>{ const b=e.target.closest&&e.target.closest('[data-lqe-son]'); if(b){ e.preventDefault(); pon(!on()); } });
  addEventListener('storage',e=>{ if(e.key===LS){ if(!on()&&C){ try{ C.close(); }catch(x){} C=M=null; } pinta(); dispatchEvent(new CustomEvent('lqe-son',{detail:on()})); } });

  /* ── intros: unos dos segundos, se saltan con un toque ── */
  const CSS=`.lqi{position:fixed;inset:0;z-index:9750;display:grid;place-items:center;overflow:hidden;cursor:pointer;opacity:0;transition:opacity .22s;background:var(--b);color:#fff;font-family:"Bricolage Grotesque",Barlow,system-ui,sans-serif;-webkit-user-select:none;user-select:none}
.lqi.on{opacity:1}.lqi-c{position:relative;display:flex;flex-direction:column;align-items:center;gap:10px;padding:0 20px;text-align:center}.lqi svg{width:min(74vw,46vh,380px);height:auto;overflow:visible}
.lqi b{font-size:clamp(26px,6.4vw,42px);line-height:1.05;letter-spacing:-.02em;font-weight:800;color:var(--c);opacity:0;animation:lqiT .42s var(--t,1.35s) cubic-bezier(.2,1.5,.4,1) both}.lqi small{font-size:clamp(16px,3.6vw,20px);font-weight:600;opacity:0;animation:lqiT .4s calc(var(--t,1.35s) + .14s) ease-out both}
@keyframes lqiT{from{opacity:0;transform:translateY(16px) scale(.9)}to{opacity:1;transform:none}}
.lqi [data-a]{transform-box:fill-box;transform-origin:50% 50%}
.lqi-gym{--b:radial-gradient(circle at 50% 40%,#5a2712,#140d0a 72%);--c:#ffb08a}.lqi-gym .d{opacity:0;animation:lqiD .24s cubic-bezier(.3,.1,.3,1.3) both}@keyframes lqiD{from{opacity:0;transform:translateX(var(--x))}40%{opacity:1}to{opacity:1;transform:none}}
.lqi-gym .bar{animation:lqiB .46s 1.12s cubic-bezier(.3,1.6,.5,1) both}@keyframes lqiB{from{transform:translateY(126px)}to{transform:none}}.lqi-gym .atl{animation:lqiA .46s 1.12s cubic-bezier(.3,1.5,.5,1) both}@keyframes lqiA{from{transform:translateY(5px) scale(1.04,.93)}to{transform:none}}.lqi-gym .atl{transform-origin:50% 100%}
.lqi-gym .ch{opacity:0;animation:lqiCh .6s 1.42s ease-out both}@keyframes lqiCh{0%{opacity:0;transform:scale(.4)}35%{opacity:1}100%{opacity:0;transform:scale(1.35)}}
.lqi-taller{--b:radial-gradient(circle at 50% 42%,#14564b,#06201c 74%);--c:#8ff3d6}.lqi-taller .f{transform-origin:50% 100%;animation:lqiF .3s cubic-bezier(.3,1.7,.5,1) both}@keyframes lqiF{from{transform:scaleY(.08);opacity:0}30%{opacity:1}to{transform:none;opacity:1}}
.lqi-taller .gu{animation:lqiG .26s 1.1s cubic-bezier(.4,0,.3,1) both}@keyframes lqiG{from{transform:translateY(190px)}to{transform:none}}.lqi-taller .ma{animation:lqiM .34s 1.34s ease-out both}@keyframes lqiM{0%{transform:none}35%{transform:scale(1.09,.93)}100%{transform:none}}
.lqi-acel{--b:radial-gradient(circle at 50% 100%,#3a2a86,#0a0d2a 70%);--c:#a5f0ff;--t:1.5s}.lqi-acel .n{font:800 110px "Bricolage Grotesque",system-ui,sans-serif;fill:#ffd166;opacity:0;animation:lqiN .35s linear both}@keyframes lqiN{0%{opacity:0;transform:scale(1.7)}22%{opacity:1;transform:none}82%{opacity:1}100%{opacity:0;transform:scale(.7)}}
.lqi-acel .co{animation:lqiR 1.15s 1.12s cubic-bezier(.55,0,.85,.4) both}@keyframes lqiR{0%{transform:none}12%{transform:translate(-2px,3px)}20%{transform:translate(2px,2px)}100%{transform:translateY(-125vh)}}.lqi-acel .fu{transform-origin:50% 0;opacity:0;animation:lqiFu .12s 1.08s infinite alternate}@keyframes lqiFu{from{opacity:.75;transform:scaleY(.8)}to{opacity:1;transform:scaleY(1.25)}}
.lqi-acel i{position:absolute;top:-30vh;width:2px;height:22vh;border-radius:2px;background:linear-gradient(transparent,#bfe9ff);opacity:0;animation:lqiS .5s linear infinite}@keyframes lqiS{0%{opacity:0;transform:none}20%{opacity:.8}100%{opacity:0;transform:translateY(150vh)}}
.lqi-mt{--b:radial-gradient(circle at 50% 42%,#4a2f7a,#120b22 72%);--c:#ffe08a;--t:1.6s}.lqi-mt .h1{transform-origin:160px 130px;transform-box:view-box;animation:lqiH 1.65s cubic-bezier(.6,0,.6,1) both}@keyframes lqiH{to{transform:rotate(-2160deg)}}.lqi-mt .h2{transform-origin:160px 130px;transform-box:view-box;animation:lqiH2 1.65s cubic-bezier(.6,0,.6,1) both}@keyframes lqiH2{to{transform:rotate(-360deg)}}
.lqi-mt .an{opacity:0;animation:lqiO .9s infinite ease-out}@keyframes lqiO{0%{opacity:0;transform:scale(.55)}25%{opacity:.75}100%{opacity:0;transform:scale(1.6)}}.lqi-mt .re{animation:lqiM .4s 1.62s ease-out both}.lqi-mt .an2{font:800 24px "Space Mono",monospace;fill:#ffe08a;opacity:0;animation:lqiY .2s linear both}@keyframes lqiY{0%,100%{opacity:0}15%,85%{opacity:1}}
.lqi-juegos{--b:radial-gradient(circle at 50% 42%,#7a1f45,#1d0812 74%);--c:#ffb3c4;--t:1.45s}.lqi-juegos .g{stroke-dasharray:1;stroke-dashoffset:1;animation:lqiL .22s ease-out both}@keyframes lqiL{to{stroke-dashoffset:0}}.lqi-juegos .p{animation:lqiP .24s cubic-bezier(.3,1.8,.5,1) both}@keyframes lqiP{from{opacity:0;transform:scale(0)}to{opacity:1;transform:none}}`;
  const ESC={
    gym:()=>{ const D=[[52,20,96,'.18s'],[76,16,78,'.46s'],[96,12,58,'.74s']], C2=['#e5484d','#ff5a1f','#2b6fd6'], CB=[[268,292,34],[298,268,36],[338,272,34],[362,300,30],[330,322,34],[288,324,32],[258,312,26]];
      return `<svg viewBox="0 0 320 250" aria-hidden="true"><ellipse cx="160" cy="236" rx="112" ry="8" fill="#0006"/><clipPath id="lqiPiso"><rect x="0" y="-40" width="320" height="262"/></clipPath><g clip-path="url(#lqiPiso)"><g class="bar"><path d="M104 74L116 176M216 74L204 176" stroke="#c95c8c" stroke-width="10" stroke-linecap="round"/></g></g>
      <g class="atl" data-a><g transform="translate(-106 -83) scale(.85)"><path d="M292 340L282 368M330 340L340 368" stroke="#c95c8c" stroke-width="9" stroke-linecap="round"/><rect x="264" y="362" width="30" height="13" rx="6" fill="#ff5a1f"/><rect x="330" y="362" width="30" height="13" rx="6" fill="#ff5a1f"/>${CB.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r+3}" fill="#c95c8c"/>`).join('')}${CB.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#f6a5c8"/>`).join('')}
      <g fill="none" stroke="#d97aa5" stroke-width="4" stroke-linecap="round"><path d="M311 240Q300 285 313 352M262 282q14-10 22 4M340 252q-6 14 10 18M352 318q-14-2-16 12M270 330q10-12 22-2M372 286q-12 6-8 18"/></g><path d="M256 258Q310 228 366 252" fill="none" stroke="#ff5a1f" stroke-width="11" stroke-linecap="round"/><path d="M362 252l18-10M362 254l20 4" stroke="#ff5a1f" stroke-width="6" stroke-linecap="round"/>
      <circle cx="293" cy="280" r="11" fill="#fff"/><circle cx="329" cy="280" r="11" fill="#fff"/><circle cx="295" cy="277" r="5.5" fill="#15181b"/><circle cx="327" cy="277" r="5.5" fill="#15181b"/><path d="M280 263l20 7M342 263l-20 7" stroke="#15181b" stroke-width="4.5" stroke-linecap="round"/><rect x="298" y="294" width="26" height="12" rx="4" fill="#fff" stroke="#15181b" stroke-width="3"/><path d="M307 294v12M315 294v12" stroke="#15181b" stroke-width="2"/></g></g>
      <g class="bar"><rect x="24" y="66" width="272" height="10" rx="5" fill="#dfe4ea"/>${D.map(([x,w,h,t],i)=>`<rect class="d" style="--x:-90px;animation-delay:${t}" x="${x-24}" y="${71-h/2}" width="${w}" height="${h}" rx="5" fill="${C2[i]}" stroke="#2b1410" stroke-width="2"/><rect class="d" style="--x:90px;animation-delay:${t}" x="${344-x-w}" y="${71-h/2}" width="${w}" height="${h}" rx="5" fill="${C2[i]}" stroke="#2b1410" stroke-width="2"/>`).join('')}<rect x="93" y="58" width="22" height="26" rx="9" fill="#f6a5c8" stroke="#c95c8c" stroke-width="3"/><rect x="205" y="58" width="22" height="26" rx="9" fill="#f6a5c8" stroke="#c95c8c" stroke-width="3"/></g>
      <g class="ch" data-a stroke="#ffd23f" stroke-width="7" stroke-linecap="round"><path d="M160 22V2M110 30L98 12M210 30l12-18M66 48L48 36M254 48l18-12"/></g></svg>`; },
    taller:()=>{ const P=[[52,96,'#f06292','yo','-26 82 200'],[98,128,'#26c6da','tú','-9 118 200'],[142,142,'#e8e2da','él','0'],[186,130,'#e6b93f','nos.','9 202 200'],[230,104,'#a98bff','ellos','24 238 200']];
      return `<svg viewBox="0 0 320 290" aria-hidden="true"><g class="ma" data-a>${P.map(([x,h,c,l,r],i)=>`<g transform="rotate(${r})"><g class="f" data-a style="animation-delay:${.18+i*.17}s"><rect x="${x}" y="${186-h}" width="38" height="${h+26}" rx="19" fill="#e9be98"/><rect x="${x}" y="${186-h+44}" width="38" height="${h-18}" fill="${c}"/><text x="${x+19}" y="${186-h+28}" text-anchor="middle" font-size="13" font-weight="800" fill="#3b2417">${l}</text></g></g>`).join('')}
      <path d="M70 178q90-34 180 0l-8 74q-82 30-164 0z" fill="#e9be98"/><clipPath id="lqiMano"><path d="M70 178q90-34 180 0l-8 74q-82 30-164 0z"/></clipPath><g clip-path="url(#lqiMano)"><g class="gu" data-a><rect x="60" y="150" width="200" height="130" fill="#f2761b"/><path d="M70 236h180" stroke="#1e1612" stroke-width="4" stroke-dasharray="9 7"/><path d="M160 178l9 18 20 3-15 14 4 20-18-10-18 10 4-20-15-14 20-3z" fill="#ffd98a"/></g></g></g></svg>`; },
    acel:()=>`<svg viewBox="0 0 320 270" aria-hidden="true">${['3','2','1'].map((n,i)=>`<text class="n" data-a style="animation-delay:${.08+i*.36}s" x="160" y="96" text-anchor="middle">${n}</text>`).join('')}
      <g class="co" data-a><path class="fu" data-a d="M142 226q18 62 36 0z" fill="#ff9a3c"/><path class="fu" data-a d="M150 226q10 36 20 0z" fill="#ffe08a"/><path d="M124 200l-22 34 30-10zM196 200l22 34-30-10z" fill="#ff5fd2"/><path d="M160 112c30 26 38 62 32 114h-64c-6-52 2-88 32-114z" fill="#f4f7ff"/><path d="M160 112c14 12 23 26 28 42h-56c5-16 14-30 28-42z" fill="#ff5fd2"/><circle cx="160" cy="178" r="14" fill="#7ee8fa" stroke="#2b2f66" stroke-width="5"/></g></svg>${Array.from({length:16},(_,i)=>`<i style="left:${(i*6.6+3-50).toFixed(1)}vw;margin-left:50%;animation-delay:${(1.16+(i*37%50)/100).toFixed(2)}s"></i>`).join('')}`,
    mt:()=>`<svg viewBox="0 0 320 260" aria-hidden="true">${[0,.3,.6].map(d=>`<circle class="an" data-a style="animation-delay:${d}s" cx="160" cy="130" r="104" fill="none" stroke="#c4a7ff" stroke-width="5"/>`).join('')}
      <g class="re" data-a><circle cx="160" cy="130" r="92" fill="#f2c14e"/><circle cx="160" cy="130" r="80" fill="#fff7df"/>${Array.from({length:12},(_,i)=>{ const a=i*Math.PI/6, L=i%3?68:62; return `<path d="M${(160+Math.sin(a)*74).toFixed(1)} ${(130-Math.cos(a)*74).toFixed(1)}L${(160+Math.sin(a)*L).toFixed(1)} ${(130-Math.cos(a)*L).toFixed(1)}" stroke="#4a2f7a" stroke-width="${i%3?3:6}" stroke-linecap="round"/>`; }).join('')}
      <rect x="118" y="158" width="84" height="32" rx="7" fill="#1d1530"/>${['2026','1994','1910','1810','2031','2048'].map((y,i)=>`<text class="an2" style="animation-delay:${(.1+i*.25).toFixed(2)}s" x="160" y="182" text-anchor="middle">${y}</text>`).join('')}<text class="an2" style="animation:lqiT .2s 1.62s both" x="160" y="182" text-anchor="middle">¡YA!</text>
      <g class="h2"><path d="M160 130V88" stroke="#4a2f7a" stroke-width="9" stroke-linecap="round"/></g><g class="h1"><path d="M160 130V68" stroke="#d9264d" stroke-width="6" stroke-linecap="round"/></g><circle cx="160" cy="130" r="8" fill="#4a2f7a"/></g></svg>`,
    juegos:()=>{ const eq=(x,y)=>`<path d="M${x-22} ${y-22}l44 44M${x+22} ${y-22}l-44 44" stroke="#ffd23f" stroke-width="13" stroke-linecap="round"/>`, ce=(x,y)=>`<circle cx="${x}" cy="${y}" r="24" fill="none" stroke="#7ee8fa" stroke-width="13"/>`;
      return `<svg viewBox="0 0 320 260" aria-hidden="true"><g stroke="#fff" stroke-width="9" stroke-linecap="round" fill="none">${['M122 14v232','M198 14v232','M44 92h232','M44 168h232'].map((d,i)=>`<path class="g" pathLength="1" style="animation-delay:${i*.04}s" d="${d}"/>`).join('')}</g>${[[eq,84,52],[ce,236,52],[eq,160,130],[ce,84,208],[eq,236,208]].map(([f,x,y],i)=>`<g class="p" data-a style="animation-delay:${.18+i*.2}s">${f(x,y)}</g>`).join('')}<path class="g" pathLength="1" style="animation-delay:1.22s;animation-duration:.18s" d="M50 18L270 242" stroke="#ff5f82" stroke-width="12" stroke-linecap="round"/></svg>`; } };
  const TX={gym:['Gimnasio gramatical','¡A entrenar!',2350],taller:['Taller de conjugación','¡Ponte el guante!',2300],acel:['Acelerador de vocabulario','¡Despegue!',2450],mt:['Máquina del tiempo','¿A dónde viajamos?',2650],juegos:['Juegos','¡Que gane el mejor!',2450]};
  let cap=null;
  function corta(){ if(cap) cap(); }
  function intro(k,fin){ corta(); const T=TX[k]; if(!T){ if(fin) fin(); return; }
    if(quieto()){ fx('abre',k); if(fin) fin(); return; }
    if(!document.getElementById('lqiCss')){ const s=document.createElement('style'); s.id='lqiCss'; s.textContent=CSS; document.head.appendChild(s); }
    const o=document.createElement('div'); o.className='lqi lqi-'+k; o.setAttribute('aria-hidden','true'); o.setAttribute('data-sin-son',''); o.innerHTML=`<div class="lqi-c">${ESC[k]()}<b>${T[0]}</b><small>${T[1]}</small></div>`; document.body.appendChild(o);
    ultimo=ya(); toca(FI[k],G.intro[k]); requestAnimationFrame(()=>requestAnimationFrame(()=>o.classList.add('on')));
    let listo=false; const tecla=e=>{ if(e.key==='Escape'||e.key==='Enter'||e.key===' '){ e.preventDefault(); e.stopPropagation(); ter(); } };
    const ter=()=>{ if(listo) return; listo=true; cap=null; clearTimeout(tm); removeEventListener('keydown',tecla,true); o.style.pointerEvents='none'; o.classList.remove('on'); setTimeout(()=>o.remove(),240); if(fin) fin(); }, tm=setTimeout(ter,T[2]);
    cap=ter; o.addEventListener('click',e=>{ e.stopPropagation(); if(M&&C) try{ const g=M; g.gain.setTargetAtTime(0,C.currentTime,.03); M=salida(C); }catch(x){} ter(); }); addEventListener('keydown',tecla,true); }

  window.LQESon=Object.assign(api,{fx,intro,corta,enIntro:()=>!!cap,on,pon,pinta,hace:()=>ya()-gesto,temas:F,_kit:kit,_fi:FI,_sal:salida,_g:G});
  const arr=()=>{ pinta(); if(VIGILA){ const r=document.querySelector(VIGILA); if(r) vigila(r); } };
  document.readyState==='loading'?document.addEventListener('DOMContentLoaded',arr):arr();
})();
