// netlify/functions/chat.js
// Intermediario entre el portal (alumno y maestro) y la API de Anthropic.
// La API key vive en las variables de entorno de Netlify (ANTHROPIC_API_KEY_LQEE03).
//
// Cambios (dic. 2026):
//  · max_tokens 1000 → 4000. El modelo nuevo «piensa» antes de contestar y ese pensamiento
//    cuenta dentro de max_tokens: con 1000 a veces se acababa ANTES de escribir la respuesta
//    y el portal mostraba «No pude revisar (respuesta vacía)».
//  · Content-Length en BYTES (Buffer.byteLength): con acentos y ñ el largo en letras no coincide.
//  · Límites de tamaño para que nadie mande textos gigantes a la API (cuidan tu saldo).
//  · Si aun así llega sin texto, se responde con un error claro en lugar de vacío.
//  · 🧭 Plan de práctica: el maestro puede pedir la respuesta con un formato fijo (body.esquema). A los alumnos se les ignora.
//
// 📟 Uso de la IA (22 dic. 2026):
//  · Solo contesta a alumnos con código activo, o al maestro con su sesión.
//  · Anota en Firebase cuánto gastó cada alumno (números y actividad; NUNCA lo que escribió):
//      uso_ia/m/<AAAA-MM>/al/<CÓDIGO__nombre> = {n, e, s, um, t, d/<día>/{n,um}, a/<actividad>/{n,um}} · tot · d/<día>
//      n = usos · e / s = tokens de entrada / salida · um = millonésimas de dólar
//  · Respeta uso_ia/cfg (se maneja desde el panel): {on, dia, mes, al/<alumno>/{dia, pausa, xd, xn}}. Tope apagado mientras on no sea true.
//  · Para anotar necesita la variable de entorno LQE_FB_SECRET (secreto de la base de datos de Firebase).
//    Sin ella la IA funciona igual, pero no se lleva la cuenta ni se aplican topes.

const https = require('https');

const MODEL = process.env.LQE_MODEL || 'claude-sonnet-5';
const MAX_TOKENS = 4000;
const MAX_SYSTEM = 15000;      // caracteres del prompt de sistema
const MAX_TOTAL = 60000;       // caracteres de todos los mensajes juntos
const MAX_MESSAGES = 40;
const MAX_ESQUEMA = 5000;      // caracteres del formato de respuesta (solo maestro)
const DB_HOST = 'lqe---chat-default-rtdb.firebaseio.com';

// Dólares por millón de tokens = millonésimas de dólar por token: [entrada, salida, escribir caché, leer caché]
const PRECIOS = [
  ['claude-haiku-5-5', [0.10, 0.50, 0.125, 0.01]],
  ['claude-haiku-4-5', [1, 5, 1.25, 0.10]],
  ['claude-sonnet-5-', [2, 10, 2.50, 0.10]],
  ['claude-sonnet-5', [2, 10, 2.50, 0.20]]
];
function costo(model, u) {
  const p = (PRECIOS.find(x => String(model || '').indexOf(x[0]) === 0) || PRECIOS[PRECIOS.length - 1])[1];
  return Math.round((u.input_tokens || 0) * p[0] + (u.output_tokens || 0) * p[1]
    + (u.cache_creation_input_tokens || 0) * p[2] + (u.cache_read_input_tokens || 0) * p[3]);
}

function callAnthropicAPI(apiKey, messages, systemPrompt, esquema) {
  return new Promise((resolve, reject) => {
    const req0 = { model: MODEL, max_tokens: esquema ? 6000 : MAX_TOKENS, system: systemPrompt, messages };
    if (esquema) req0.output_config = { effort: 'medium', format: { type: 'json_schema', schema: esquema } };
    const payload = JSON.stringify(req0);
    const options = {
      hostname: 'api.anthropic.com', port: 443, path: '/v1/messages', method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      }
    };
    const req = https.request(options, (res) => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (res.statusCode === 200) resolve(parsed);
          else reject(new Error(`API error: ${(parsed.error && parsed.error.message) || 'unknown error'}`));
        } catch (e) { reject(new Error(`Failed to parse response: ${e.message}`)); }
      });
    });
    req.on('error', (e) => reject(new Error(`Request failed: ${e.message}`)));
    req.write(payload);
    req.end();
  });
}

/* ── Firebase (REST). Nunca lanza error: {st: código HTTP (0 = sin conexión), v: valor} ── */
function fb(method, path, auth, body) {
  return new Promise((resolve) => {
    const payload = body === undefined ? null : JSON.stringify(body);
    const headers = payload === null ? {} : { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) };
    const req = https.request({
      hostname: DB_HOST, port: 443, method, headers,
      path: '/' + path.split('/').map(encodeURIComponent).join('/') + '.json' + (auth ? '?auth=' + encodeURIComponent(auth) : '')
    }, (res) => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', (c) => { data += c; });
      res.on('end', () => { let v = null; try { v = JSON.parse(data); } catch (e) {} resolve({ st: res.statusCode, v: res.statusCode === 200 ? v : null }); });
    });
    req.setTimeout(2500, () => req.destroy());
    req.on('error', () => resolve({ st: 0, v: null }));
    if (payload !== null) req.write(payload);
    req.end();
  });
}
const mas = (n) => ({ '.sv': { increment: n } });
function hoyMX() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }

/* ¿Quién pide? → {key} del alumno, {key:'MAESTRO'} o {no: motivo} */
async function quien(al) {
  al = al && typeof al === 'object' ? al : {};
  if (al.m) {                                           // sesión de maestro: Firebase comprueba la credencial
    let uid = '';
    try { uid = JSON.parse(Buffer.from(String(al.m).split('.')[1], 'base64').toString('utf8')).user_id || ''; } catch (e) {}
    if (/^[A-Za-z0-9]{10,128}$/.test(uid)) {
      const r = await fb('GET', 'admins/' + uid, String(al.m));
      if (r.st === 200 && (r.v === true || r.v === 'true')) return { key: 'MAESTRO', maestro: true };
    }
    return { no: 'tu sesión de maestro caducó; entra otra vez en 🛡️ Seguridad' };
  }
  const code = String(al.c || '').trim().toUpperCase();
  if (!code) return { no: 'recarga la página para seguir usando el tutor' };
  if (code.length > 40 || /[.#$\[\]\/\u0000-\u001f]/.test(code)) return { no: 'tu código no es válido' };
  const r = await fb('GET', 'access/codes/' + code);
  if (r.st === 200) {
    if (!r.v || !r.v.active) return { no: 'tu código ya no está activo; escríbele a tu maestro' };
    if (r.v.expires && Date.now() > r.v.expires) return { no: 'tu acceso ya venció; escríbele a tu maestro' };
  }                                                     // si Firebase no contesta, no se castiga al alumno
  const k = String(al.k || '');
  return { key: k.indexOf(code + '__') === 0 && /^[a-z0-9-]{1,40}$/.test(k.slice(code.length + 2)) ? k : code };
}

/* ¿Puede usar la IA ahora? → null o {tipo, msg}. El maestro no tiene tope. */
async function freno(q, secret, dia) {
  if (!secret || q.maestro) return null;
  const mes = dia.slice(0, 7), dd = dia.slice(8);
  const [c, u, t] = await Promise.all([fb('GET', 'uso_ia/cfg', secret),
    fb('GET', `uso_ia/m/${mes}/al/${q.key}/d/${dd}/n`, secret), fb('GET', `uso_ia/m/${mes}/tot/um`, secret)]);
  const cfg = c.v || {}, mio = (cfg.al && cfg.al[q.key]) || {};
  if (mio.pausa === true) return { tipo: 'pausa', msg: 'tu maestro pausó la revisión con IA; escríbele si tienes dudas' };
  if (cfg.on !== true) return null;
  if (cfg.mes > 0 && (t.v || 0) >= cfg.mes * 1e6) return { tipo: 'mes', msg: 'el tutor ya terminó sus revisiones de este mes; vuelve el día 1' };
  const base = mio.dia > 0 ? mio.dia : cfg.dia;
  if (base > 0) {
    const lim = base + (mio.xd === dia ? (mio.xn || 0) : 0);
    if ((u.v || 0) >= lim) return { tipo: 'dia', msg: `ya usaste tus ${lim} revisiones de hoy; mañana tienes más 🌙` };
  }
  return null;
}

/* Anota el gasto. Los incrementos los suma Firebase, así que dos usos al mismo tiempo no se pisan. */
async function anotar(q, act, response, secret, dia) {
  const u = response.usage || {}, um = costo(response.model || MODEL, u), dd = dia.slice(8);
  const e = (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0), s = u.output_tokens || 0;
  const a = String(act || 'Otra').replace(/[.#$\[\]\/\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90) || 'Otra';
  const b = `al/${q.key}`, p = {};
  p[`${b}/n`] = mas(1); p[`${b}/e`] = mas(e); p[`${b}/s`] = mas(s); p[`${b}/um`] = mas(um); p[`${b}/t`] = { '.sv': 'timestamp' };
  p[`${b}/d/${dd}/n`] = mas(1); p[`${b}/d/${dd}/um`] = mas(um);
  p[`${b}/a/${a}/n`] = mas(1); p[`${b}/a/${a}/um`] = mas(um);
  p['tot/n'] = mas(1); p['tot/um'] = mas(um); p[`d/${dd}/n`] = mas(1); p[`d/${dd}/um`] = mas(um);
  const r = await fb('PATCH', `uso_ia/m/${dia.slice(0, 7)}`, secret, p);
  if (r.st !== 200) console.error('No se pudo anotar el uso. Firebase:', r.st);
}

exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json'
  };
  const di = (statusCode, o) => ({ statusCode, headers, body: JSON.stringify(o) });
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (event.httpMethod !== 'POST') return di(405, { error: 'Method not allowed' });

  try {
    const body = JSON.parse(event.body || '{}');
    const secret = process.env.LQE_FB_SECRET || '';

    // El panel pregunta si la medición está lista (no gasta IA)
    if (body.estado) {
      const q = await quien(body.al);
      if (!q.maestro) return di(200, { error: q.no || 'solo el maestro puede ver esto' });
      let registro = 'falta';
      if (secret) { const r = await fb('PATCH', 'uso_ia/srv', secret, { t: { '.sv': 'timestamp' } }); registro = r.st === 200 ? 'si' : r.st === 0 ? 'conexion' : 'rechazada'; }
      return di(200, { ok: true, registro, modelo: MODEL });
    }

    const { messages, systemPrompt } = body;
    if (!messages || !Array.isArray(messages) || !messages.length) return di(400, { error: 'Invalid messages' });
    const total = messages.reduce((n, m) => n + (typeof m.content === 'string' ? m.content.length : JSON.stringify(m.content || '').length), 0);
    if (messages.length > MAX_MESSAGES || total > MAX_TOTAL || String(systemPrompt || '').length > MAX_SYSTEM) {
      return di(413, { error: 'El texto es demasiado largo. Intenta con menos.' });
    }

    const apiKey = process.env.ANTHROPIC_API_KEY_LQEE03;
    if (!apiKey) {
      console.error('API key not found in environment');
      return di(500, { error: 'Server configuration error' });
    }

    const dia = hoyMX();
    const q = await quien(body.al);
    if (q.no) return di(200, { error: q.no, tope: 'acceso' });
    const f = await freno(q, secret, dia);
    if (f) return di(200, { error: f.msg, tope: f.tipo });

    const esquema = q.maestro && body.esquema && typeof body.esquema === 'object' && JSON.stringify(body.esquema).length <= MAX_ESQUEMA ? body.esquema : null;
    const response = await callAnthropicAPI(apiKey, messages, systemPrompt || 'You are a helpful assistant.', esquema);
    if (secret) await anotar(q, body.act, response, secret, dia);
    const hasText = Array.isArray(response.content) && response.content.some(b => b.type === 'text' && b.text);
    if (!hasText) {
      console.error('Respuesta sin texto. stop_reason:', response.stop_reason);
      return di(200, { error: 'la IA no alcanzó a contestar; inténtalo de nuevo' });
    }
    return di(200, response);
  } catch (error) {
    console.error('Error:', error.message);
    return di(500, { error: error.message });
  }
};

// lo usa plan.js (🧭 plan de práctica del alumno)
exports._plan = { quien, freno, anotar, fb, callAnthropicAPI, hoyMX };
