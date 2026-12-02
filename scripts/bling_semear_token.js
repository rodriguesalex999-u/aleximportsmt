/* Guarda os tokens do Bling no cofre (Redis REST: Upstash / Vercel KV) para a função da Vercel poder renová-los.
   Uso (uma vez, depois de criar o cofre na Vercel):
     KV_REST_API_URL=... KV_REST_API_TOKEN=... node scripts/bling_semear_token.js
   Lê os tokens de G:/Meu Drive/GERAL/CREDENCIAIS-SEGURAS/chaves/APIs/BLING-SITE-ALEX.env. Não imprime nenhum segredo. */
const fs = require('fs');
const ARQ = process.env.BLING_ENV_FILE || 'G:/Meu Drive/GERAL/CREDENCIAIS-SEGURAS/chaves/APIs/BLING-SITE-ALEX.env';
const url = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/$/, '');
const tk = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
if (!url || !tk) { console.error('Faltam KV_REST_API_URL e KV_REST_API_TOKEN'); process.exit(1); }
const env = {};
for (const l of fs.readFileSync(ARQ, 'utf8').split(/\r?\n/)) { const m = l.match(/^([A-Z_]+)=(.*)$/); if (m) env[m[1]] = m[2].trim(); }
const arqTime = fs.statSync(ARQ).mtimeMs;
const valor = JSON.stringify({ access: env.BLING_ACCESS_TOKEN, refresh: env.BLING_REFRESH_TOKEN, expira_em: arqTime + (Number(env.BLING_TOKEN_EXPIRES_IN) || 21600) * 1000 });
fetch(url, { method: 'POST', headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' }, body: JSON.stringify(['SET', 'bling:tokens', valor]) })
  .then(r => r.json()).then(j => { console.log(j.result === 'OK' ? 'Tokens do Bling guardados no cofre.' : 'Falhou: ' + (j.error || 'resposta inesperada')); process.exit(j.result === 'OK' ? 0 : 1); })
  .catch(e => { console.error('Falhou:', e.message); process.exit(1); });
