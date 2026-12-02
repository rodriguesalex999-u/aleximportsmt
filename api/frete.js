/* POST /api/frete  { cep, itens:[{id,q}] }
   Devolve as opções de frete do Melhor Envios para o carrinho (preço do produto e peso vêm do servidor). */
const { resolverItens, pacote, erro } = require('./_lib/catalogo.js');
const { cotar } = require('./_lib/melhorenvio.js');
const { responder, tratar, soDigitos, lerCorpo } = require('./_lib/http.js');

module.exports = async function handler(req, res) {
  try {
    if (req.method !== 'POST') return responder(res, 405, { ok: false, erro: 'Use POST' });
    const b = lerCorpo(req);
    const cep = soDigitos(b.cep);
    if (cep.length !== 8) throw erro('CEP inválido');
    const { itens, subtotal_centavos } = resolverItens(b.itens);
    const opcoes = await cotar({ cepDestino: cep, pacote: pacote(itens), valorSegurado: subtotal_centavos / 100 });
    if (!opcoes.length) throw erro('Nenhuma transportadora atende esse CEP com esse pedido. Fale pelo WhatsApp.', 422);
    return responder(res, 200, { ok: true, subtotal_centavos, opcoes });
  } catch (e) { return tratar(res, e); }
};
