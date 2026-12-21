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

const https = require('https');

const MODEL = process.env.LQE_MODEL || 'claude-sonnet-5';
const MAX_TOKENS = 4000;
const MAX_SYSTEM = 15000;      // caracteres del prompt de sistema
const MAX_TOTAL = 60000;       // caracteres de todos los mensajes juntos
const MAX_MESSAGES = 40;

function callAnthropicAPI(apiKey, messages, systemPrompt) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify({ model: MODEL, max_tokens: MAX_TOKENS, system: systemPrompt, messages });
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

exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json'
  };
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (event.httpMethod !== 'POST') return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };

  try {
    const body = JSON.parse(event.body || '{}');
    const { messages, systemPrompt } = body;
    if (!messages || !Array.isArray(messages) || !messages.length) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid messages' }) };
    }
    const total = messages.reduce((n, m) => n + (typeof m.content === 'string' ? m.content.length : JSON.stringify(m.content || '').length), 0);
    if (messages.length > MAX_MESSAGES || total > MAX_TOTAL || String(systemPrompt || '').length > MAX_SYSTEM) {
      return { statusCode: 413, headers, body: JSON.stringify({ error: 'El texto es demasiado largo. Intenta con menos.' }) };
    }

    const apiKey = process.env.ANTHROPIC_API_KEY_LQEE03;
    if (!apiKey) {
      console.error('API key not found in environment');
      return { statusCode: 500, headers, body: JSON.stringify({ error: 'Server configuration error' }) };
    }

    const response = await callAnthropicAPI(apiKey, messages, systemPrompt || 'You are a helpful assistant.');
    const hasText = Array.isArray(response.content) && response.content.some(b => b.type === 'text' && b.text);
    if (!hasText) {
      console.error('Respuesta sin texto. stop_reason:', response.stop_reason);
      return { statusCode: 200, headers, body: JSON.stringify({ error: 'la IA no alcanzó a contestar; inténtalo de nuevo' }) };
    }
    return { statusCode: 200, headers, body: JSON.stringify(response) };
  } catch (error) {
    console.error('Error:', error.message);
    return { statusCode: 500, headers, body: JSON.stringify({ error: error.message }) };
  }
};
