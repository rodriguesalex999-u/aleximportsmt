/* Catálogo oficial no servidor (a mesma fonte do site: catalogo.json).
   O PREÇO, o peso e as medidas vêm SEMPRE daqui, nunca do navegador. */
const cat = require('../../catalogo.json');

const porId = new Map(cat.produtos.map(p => [p.id, p]));

/* Recebe [{id, q}] do navegador e devolve os itens reais (preço do servidor).
   Lança Error com .status 400 se algo for inválido. */
function resolverItens(brutos) {
  if (!Array.isArray(brutos) || !brutos.length) throw erro('Carrinho vazio');
  if (brutos.length > 20) throw erro('Itens demais no carrinho');
  const mapa = new Map();
  for (const b of brutos) {
    const p = porId.get(String((b && b.id) || ''));
    if (!p) throw erro('Produto não encontrado no catálogo: ' + String((b && b.id) || '').slice(0, 60));
    const q = Math.floor(Number(b.q));
    if (!(q >= 1 && q <= 20)) throw erro('Quantidade inválida');
    mapa.set(p.id, (mapa.get(p.id) || 0) + q);
  }
  const itens = [];
  for (const [id, q] of mapa) {
    const p = porId.get(id);
    if (q > 20) throw erro('Quantidade inválida');
    itens.push({
      id, nome: p.nome, q, ...(p.codigo ? { codigo: String(p.codigo) } : {}), ...(p.bling_id ? { bling_id: Number(p.bling_id) } : {}),
      preco_centavos: Math.round(p.preco * 100),
      peso: p.peso, comprimento: p.comprimento, largura: p.largura, altura: p.altura,
    });
  }
  const subtotal_centavos = itens.reduce((s, i) => s + i.preco_centavos * i.q, 0);
  return { itens, subtotal_centavos };
}

/* Um único pacote: peso somado; comprimento e largura = maiores; altura = soma (empilhado). */
function pacote(itens) {
  let peso = 0, comprimento = 1, largura = 1, altura = 0;
  for (const i of itens) {
    peso += i.peso * i.q;
    comprimento = Math.max(comprimento, i.comprimento);
    largura = Math.max(largura, i.largura);
    altura += i.altura * i.q;
  }
  const r = {
    peso: Math.max(0.1, Math.round(peso * 1000) / 1000),
    comprimento: Math.ceil(comprimento), largura: Math.ceil(largura), altura: Math.max(2, Math.ceil(altura)),
  };
  if (r.peso > 30 || r.altura > 100) throw erro('Pedido grande demais para um pacote. Finalize pelo WhatsApp que combinamos o envio.');
  return r;
}

function erro(msg, status = 400) { const e = new Error(msg); e.status = status; return e; }

module.exports = { resolverItens, pacote, erro, catalogo: cat };
