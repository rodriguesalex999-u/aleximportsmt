/* Testa as rotas /api localmente, sem gastar saldo (cotação é grátis; não gera etiqueta).
   Uso:  node scripts/testar_api.js [caminho-do-arquivo-com-token]
   O token é lido do arquivo e NUNCA é impresso. Sem token, só roda os testes que não dependem do Melhor Envios. */
const fs = require('fs');
const path = require('path');
const arqToken = process.argv[2] || 'G:/Meu Drive/GERAL/CREDENCIAIS-SEGURAS/chaves/APIs/chave_melhor_envios.env';
if (!process.env.ME_API_TOKEN && fs.existsSync(arqToken)) {
  const t = fs.readFileSync(arqToken, 'utf8').split(/\r?\n/).map(l => l.trim()).find(l => /^token\s*=/i.test(l) || /^eyJ/.test(l));
  if (t) process.env.ME_API_TOKEN = t.replace(/^token\s*=\s*/i, '').replace(/^["']|["']$/g, '');
}
process.env.ME_FROM_CEP = process.env.ME_FROM_CEP || '78015140';
const temToken = !!process.env.ME_API_TOKEN;

const frete = require('../api/frete.js'), pedido = require('../api/pedido.js'), cep = require('../api/cep.js');
async function chamar(h, { method = 'POST', body, query } = {}) {
  return new Promise((resolve, reject) => {
    const res = { _h: {}, status(c) { this.code = c; return this; }, setHeader(k, v) { this._h[k] = v; }, end(t) { resolve({ code: this.code, json: JSON.parse(t) }); } };
    Promise.resolve(h({ method, body, query: query || {} }, res)).catch(reject);
  });
}
let ok = 0, falhou = 0;
const t = (nome, cond, extra) => { if (cond) { ok++; console.log('  ok  ' + nome); } else { falhou++; console.log('  FALHOU  ' + nome, extra || ''); } };
const cli = { nome: 'Maria da Silva', telefone: '65992000000', cpf: '52998224725', email: '' };
const end = { cep: '01310100', rua: 'Av Paulista', numero: '1000', complemento: '', bairro: 'Bela Vista', cidade: 'São Paulo', uf: 'SP' };
const ID = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'catalogo.json'), 'utf8')).produtos[0].id;

(async () => {
  console.log('Validações (sem rede):');
  let r = await chamar(frete, { method: 'GET' }); t('GET em /api/frete = 405', r.code === 405);
  r = await chamar(frete, { body: { cep: '123', itens: [{ id: ID, q: 1 }] } }); t('CEP curto = 400', r.code === 400);
  r = await chamar(frete, { body: { cep: '01310100', itens: [] } }); t('carrinho vazio = 400', r.code === 400);
  r = await chamar(frete, { body: { cep: '01310100', itens: [{ id: 'nao-existe', q: 1 }] } }); t('produto fora do catálogo = 400', r.code === 400);
  r = await chamar(frete, { body: { cep: '01310100', itens: [{ id: ID, q: 0 }] } }); t('quantidade 0 = 400', r.code === 400);
  r = await chamar(frete, { body: { cep: '01310100', itens: [{ id: ID, q: 999 }] } }); t('quantidade 999 = 400', r.code === 400);
  r = await chamar(pedido, { body: { itens: [{ id: ID, q: 1 }], servico: 1, cliente: { ...cli, cpf: '11111111111' }, endereco: end } }); t('CPF inválido = 400', r.code === 400 && /CPF/.test(r.json.erro), r.json);
  r = await chamar(pedido, { body: { itens: [{ id: ID, q: 1 }], servico: 1, cliente: { ...cli, nome: 'Maria' }, endereco: end } }); t('sem sobrenome = 400', r.code === 400);
  r = await chamar(pedido, { body: { itens: [{ id: ID, q: 1 }], servico: 1, cliente: cli, endereco: { ...end, uf: 'XX' } } }); t('UF inválida = 400', r.code === 400);
  r = await chamar(cep, { method: 'GET', query: { cep: '12' } }); t('/api/cep com CEP curto = 400', r.code === 400);

  if (!temToken) { console.log('\n(sem token do Melhor Envios: testes de frete real pulados)'); return; }
  console.log('\nMelhor Envios real (só cotação):');
  r = await chamar(frete, { body: { cep: '01310100', itens: [{ id: ID, q: 1, preco: 0.01 }] } });
  t('cotação SP = 200 com opções', r.code === 200 && r.json.opcoes && r.json.opcoes.length > 0, r.json);
  if (r.code === 200) {
    t('preço do produto vem do catálogo (preço do navegador ignorado)', r.json.subtotal_centavos > 1000, r.json.subtotal_centavos);
    console.log('  opções:', r.json.opcoes.map(o => `${o.nome} R$ ${(o.preco_centavos / 100).toFixed(2)} ${o.prazo_dias}d`).join(' | '));
    const o = r.json.opcoes[0];
    const p = await chamar(pedido, { body: { itens: [{ id: ID, q: 2, preco: 0.01 }], servico: o.servico, cliente: cli, endereco: end } });
    const f2 = await chamar(frete, { body: { cep: '01310100', itens: [{ id: ID, q: 2 }] } });
    const o2 = f2.json.opcoes.find(x => x.servico === o.servico);
    t('pedido = 200 com número AI-', p.code === 200 && /^AI-[A-Z0-9]{6}$/.test(p.json.pedido_id), p.json);
    if (p.code === 200) {
      const prod = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'catalogo.json'), 'utf8')).produtos[0];
      t('total = produtos (catálogo) + frete (servidor)', p.json.total_centavos === Math.round(prod.preco * 100) * 2 + o2.preco_centavos, [p.json.total_centavos, o2.preco_centavos]);
      t('link do WhatsApp aponta para a loja', p.json.whatsapp_url.startsWith('https://wa.me/556592942810?text='));
    }
    const bad = await chamar(pedido, { body: { itens: [{ id: ID, q: 1 }], servico: 99999, cliente: cli, endereco: end } });
    t('serviço de frete inventado = 409', bad.code === 409, bad.json);
    const dest = await chamar(frete, { body: { cep: '78015140', itens: [{ id: ID, q: 1 }] } });
    t('cotação Cuiabá (mesma cidade) responde', dest.code === 200 || dest.code === 422, dest.json);
  }
  const c = await chamar(cep, { method: 'GET', query: { cep: '01310100' } });
  t('/api/cep (ViaCEP) acha a Av. Paulista', c.code === 200 && /Paulista/i.test(c.json.rua), c.json);
})().then(() => { console.log(`\n${ok} ok, ${falhou} falharam`); process.exit(falhou ? 1 : 0); }).catch(e => { console.error(e); process.exit(1); });
