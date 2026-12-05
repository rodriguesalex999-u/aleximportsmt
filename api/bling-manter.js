/* GET /api/bling-manter  -> mantém viva a chave do Bling do site (chamada 1x por dia pelo agendamento da Vercel, vercel.json "crons").
   Regra do Bling (suporte, 03/12/2026): o refresh_token dura 30 dias e cada renovação mata o anterior. Sem esta rotina, o token
   só era renovado quando entrava pedido: 30 dias sem pedido e o site parava de lançar pedidos no Bling.
   Usa a mesma renovação dos pedidos (cofre + trava), então nunca briga com um pedido renovando ao mesmo tempo.
   Só renova se o access_token já venceu ou está para vencer (dura 6 h); chamar várias vezes não gasta nada a mais.
   Quem pode chamar: o agendamento da Vercel (CRON_SECRET, se existir na Vercel; senão o agente "vercel-cron"). Não devolve token. */
const { responder } = require('./_lib/http.js');
const bling = require('./_lib/bling.js');

function autorizado(req) {
  const h = (req && req.headers) || {};
  const segredo = process.env.CRON_SECRET;
  if (segredo) return h.authorization === 'Bearer ' + segredo;
  return /^vercel-cron\//i.test(String(h['user-agent'] || ''));
}

module.exports = async function handler(req, res) {
  if (!autorizado(req)) return responder(res, 401, { ok: false, erro: 'não autorizado' });
  try {
    const t = await bling.tokenValido();
    const vence = new Date(t.expira_em).toISOString();
    console.log('BLING MANTER ok, access vence em', vence);
    return responder(res, 200, { ok: true, access_vence_em: vence });
  } catch (e) {
    console.error('BLING MANTER FALHOU', e && e.message);
    return responder(res, 500, { ok: false, erro: String(e && e.message || e).slice(0, 200) });
  }
};
