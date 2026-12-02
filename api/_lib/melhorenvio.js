/* Melhor Envios — só cotação de frete (não gasta saldo, não cria etiqueta).
   A chave fica na variável de ambiente ME_API_TOKEN da Vercel; nunca vai para o navegador.
   CEP de origem: variável ME_FROM_CEP (CEP da loja em Cuiabá).
   Formatos da API: dinheiro em REAL (38.94 = R$ 38,94), peso em kg, medidas em cm (1 a 300). */
const API = 'https://melhorenvio.com.br/api/v2';
const { erro } = require('./catalogo.js');

const cache = new Map(); // cotações iguais dentro de 10 min (instância quente)
const CACHE_MS = 10 * 60 * 1000;

async function cotar({ cepDestino, pacote, valorSegurado }) {
  const token = process.env.ME_API_TOKEN;
  const origem = String(process.env.ME_FROM_CEP || '').replace(/\D/g, '');
  if (!token || origem.length !== 8) throw erro('Frete indisponível no momento', 503);

  const chave = [origem, cepDestino, pacote.peso, pacote.comprimento, pacote.largura, pacote.altura, valorSegurado].join('|');
  const c = cache.get(chave);
  if (c && Date.now() - c.t < CACHE_MS) return c.v;

  const corpo = {
    from: { postal_code: origem, country_id: 'BR' },
    to: { postal_code: cepDestino, country_id: 'BR' },
    options: { receipt: false, own_hand: false, insurance_value: Math.max(1, valorSegurado) },
    volumes: [{ height: pacote.altura, width: pacote.largura, length: pacote.comprimento, weight: pacote.peso }],
  };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  let r, texto;
  try {
    r = await fetch(API + '/me/shipment/calculate', {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        Authorization: 'Bearer ' + token,
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'User-Agent': 'AlexImportsMT/1.0 (rodriguesalex999@gmail.com)',
      },
      body: JSON.stringify(corpo),
    });
    texto = await r.text();
  } catch (e) {
    throw erro('Não consegui falar com a transportadora agora', 502);
  } finally { clearTimeout(timer); }

  let dados;
  try { dados = JSON.parse(texto); } catch { dados = null; }
  if (r.status === 401 || r.status === 403) throw erro('Frete indisponível no momento', 503);
  if (!r.ok || !Array.isArray(dados)) {
    if (r.status === 422) throw erro('CEP não aceito pela transportadora. Confira o CEP.', 422);
    throw erro('Não consegui calcular o frete agora', 502);
  }

  const opcoes = dados
    .filter(o => o && !o.error && o.id && (o.custom_price || o.price))
    .map(o => {
      const preco = Number(o.custom_price != null ? o.custom_price : o.price);
      const dias = Number(o.custom_delivery_time != null ? o.custom_delivery_time : o.delivery_time) || null;
      return {
        servico: Number(o.id),
        nome: ((o.company && o.company.name) ? o.company.name + ' ' : '') + String(o.name || '').trim(),
        preco_centavos: Math.round(preco * 100),
        prazo_dias: dias ? dias + 1 : null, // +1 dia útil de preparo na loja
      };
    })
    .filter(o => o.preco_centavos > 0)
    .sort((a, b) => a.preco_centavos - b.preco_centavos)
    .slice(0, 5);
  cache.set(chave, { t: Date.now(), v: opcoes });
  if (cache.size > 200) cache.clear();
  return opcoes;
}

module.exports = { cotar };
