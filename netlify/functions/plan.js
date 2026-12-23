// netlify/functions/plan.js
// 🧭 Plan de práctica del alumno: verlo y pedirlo. Las reglas se revisan aquí, no en el navegador:
//  · Un plan nuevo solo si terminó TODO el anterior y ya pasó una semana desde que pidió el último.
//  · Solo para quien el maestro activó (access/planes_cfg = {m: 0 nadie · 1 solo los elegidos · 2 todos, al: {<alumno>: 1}}).
//  · El plan completo, con el diagnóstico, se guarda en access/planes/<alumno>: solo lo lee el maestro. Al alumno se le contesta nada más su semana.
// Lo que comparte con el panel está en /lqe-plan.js. Necesita LQE_FB_SECRET (el mismo de 📟 Uso de la IA).
const L = require('../../lqe-plan.js');
const { quien, freno, anotar, fb, callAnthropicAPI, hoyMX } = require('./chat.js')._plan;

const ESPERA = 90000;   // si ya se está armando uno, no se arma otro al mismo tiempo

async function lee(key, secret) {
  const N = Object.entries(L.NODOS);
  const r = await Promise.all([fb('GET', 'access/planes/' + key, secret), fb('GET', 'progress/' + key, secret), fb('GET', 'access/temas/' + key, secret)]
    .concat(N.map(([, n]) => fb('GET', n + key, secret))));
  if (r.some(x => x.st !== 200)) return null;
  const R = {}; N.forEach(([n], i) => { R[n] = r[i + 3].v || {}; });
  return { P: r[0].v && r[0].v.T ? r[0].v : null, p: Object.assign({ name: key.split('__')[1].split('-')[0].replace(/^./, c => c.toUpperCase()) }, r[1].v || {}, { key }), tm: r[2].v || {}, R };
}

/* lo único que recibe el alumno: ni diagnóstico, ni errores, ni porcentajes */
function paraAlumno(P, E) {
  return { t: P.t, by: P.by || 'maestro', msj: P.msj || '', T: E.T.map(x => ({ id: x.id, c: x.c, i: L.T[x.c][0], n: L.T[x.c][1], q: L.tu(x.q), e: x.e || '', m: x.m, ok: x.ok, av: x.av, meta: L.meta(x.id), ir: L.ir(x.id) })) };
}
async function estado(D, secret) {
  if (!D.P) { const F = L.datos(D.p, D.tm, D.R); return { on: true, plan: null, puede: F.basta, basta: F.basta }; }
  const E = L.estado(D.P, D.R), h = {};
  E.T.forEach(x => { if (x.ok && !(D.P.h || {})[x.id.replace(/\./g, '_')]) h[x.id.replace(/\./g, '_')] = Date.now(); });   // lo hecho queda hecho, aunque después reinicie una herramienta
  if (Object.keys(h).length) await fb('PATCH', `access/planes/${D.p.key}/h`, secret, h);
  return { on: true, plan: paraAlumno(D.P, E), n: E.n, tot: E.T.length, todo: E.todo, falta: E.falta, sig: E.sig, puede: E.puede, basta: true };
}

exports.handler = async (event) => {
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
  const di = (statusCode, o) => ({ statusCode, headers, body: JSON.stringify(o) });
  if (event.httpMethod !== 'POST') return di(405, { error: 'Method not allowed' });
  try {
    const body = JSON.parse(event.body || '{}'), secret = process.env.LQE_FB_SECRET || '';
    if (!secret) return di(200, { on: false, error: 'el plan todavía no está activado' });
    const q = await quien(body.al && { c: body.al.c, k: body.al.k });
    if (q.no) return di(200, { on: false, error: q.no });
    if (q.key.indexOf('__') < 1) return di(200, { on: false, error: 'escribe tu nombre en el portal para pedir tu plan' });
    const cfg = await fb('GET', 'access/planes_cfg', secret), c = cfg.v || {};
    if (cfg.st !== 200) return di(200, { error: 'no hay conexión; inténtalo otra vez' });
    if (!(+c.m === 2 || (+c.m === 1 && (c.al || {})[q.key]))) return di(200, { on: false });

    const D = await lee(q.key, secret);
    if (!D) return di(200, { error: 'no pude leer tu avance; inténtalo otra vez' });
    const S = await estado(D, secret);
    if (body.q !== 'pedir') return di(200, S);

    if (!S.puede) return di(200, Object.assign(S, { error: !S.basta ? 'primero termina un quiz' : !S.todo ? 'primero termina todo tu plan' : 'todavía no pasa una semana' }));
    const f = await freno(q, secret, hoyMX());
    if (f) return di(200, Object.assign(S, { error: f.msg }));
    const cand = `access/planes_ya/${q.key}`, ya = await fb('GET', cand, secret);
    if (ya.v && Date.now() - ya.v < ESPERA) return di(200, Object.assign(S, { error: 'tu plan ya se está armando; espera un minuto', arma: true }));
    await fb('PUT', cand, secret, Date.now());
    try {
      const F = L.datos(D.p, D.tm, D.R), pr = L.pide(F);
      const r = await callAnthropicAPI(process.env.ANTHROPIC_API_KEY_LQEE03, [{ role: 'user', content: pr.user.slice(0, 55000) }], pr.sys, L.ESQ);
      await anotar(q, 'Plan de práctica', r, secret, hoyMX());
      let o = null; try { o = JSON.parse((r.content || []).filter(b => b.type === 'text').map(b => b.text).pop()); } catch (e) {}
      const P = r.stop_reason === 'end_turn' ? L.revisa(F, pr.E, o) : null;
      if (!P) { console.error('Plan sin usar. stop_reason:', r.stop_reason); return di(200, Object.assign(S, { error: 'no salió el plan; inténtalo otra vez' })); }
      Object.assign(P, { by: 'alumno', pt: P.t, b: L.base(D.R) });
      const g = await fb('PUT', 'access/planes/' + q.key, secret, P);
      if (g.st !== 200) return di(200, Object.assign(S, { error: 'no se guardó tu plan; inténtalo otra vez' }));
      D.P = P; return di(200, Object.assign(await estado(D, secret), { nuevo: true }));
    } catch (e) {
      console.error('Plan:', e.message);
      return di(200, Object.assign(S, { error: 'no salió el plan; inténtalo otra vez' }));
    } finally { await fb('DELETE', cand, secret); }
  } catch (e) {
    console.error('Plan:', e.message);
    return di(200, { error: 'no salió el plan; inténtalo otra vez' });
  }
};
