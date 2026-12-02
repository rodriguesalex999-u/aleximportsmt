/* CRIA UM PEDIDO DE TESTE REAL no Bling (canal Loja Alex Imports MT) e depois APAGA o pedido e o contato de teste.
   Só roda com a confirmação explícita do Alex:   node scripts/bling_pedido_teste.js --confirmo
   Usa o access_token do arquivo do cofre (não renova: se vencer, avisa). Não imprime segredos. */
const fs = require('fs');
if (!process.argv.includes('--confirmo')) { console.error('Recusado: precisa de --confirmo (cria pedido de teste real no Bling).'); process.exit(2); }
const ARQ = process.env.BLING_ENV_FILE || 'G:/Meu Drive/GERAL/CREDENCIAIS-SEGURAS/chaves/APIs/BLING-SITE-ALEX.env';
const env = {};
for (const l of fs.readFileSync(ARQ, 'utf8').split(/\r?\n/)) { const m = l.match(/^([A-Z_]+)=(.*)$/); if (m) env[m[1]] = m[2].trim(); }
process.env.BLING_ACCESS_TOKEN = env.BLING_ACCESS_TOKEN; process.env.BLING_REFRESH_TOKEN = env.BLING_REFRESH_TOKEN; // sem client: não renova
const bling = require('../api/_lib/bling.js');
const CPF_TESTE = '52998224725'; // CPF de teste válido (não é de pessoa real)
(async () => {
  const p = {
    id: 'AI-TESTE' + Math.floor(Math.random() * 90 + 10), itens: [{ id: 'teste-integracao', ...(process.env.TESTE_CODIGO ? { codigo: process.env.TESTE_CODIGO, bling_id: Number(process.env.TESTE_BLING_ID) } : {}), nome: 'TESTE DE INTEGRACAO SITE (apagar)', q: 1, preco_centavos: 100 }],
    subtotal_centavos: 100, frete: { servico: 0, nome: 'Teste', preco_centavos: 0, prazo_dias: 1 }, total_centavos: 100,
    cliente: { nome: 'Teste Integracao Site', telefone: '65999999999', cpf: CPF_TESTE, email: '' },
    endereco: { cep: '78015140', rua: 'Rua de Teste', numero: '1', complemento: '', bairro: 'Centro', cidade: 'Cuiabá', uf: 'MT' },
  };
  const antes = await bling.chamar('GET', '/contatos?limite=1&criterio=1&numeroDocumento=' + CPF_TESTE);
  const jaExistia = antes.data && antes.data[0];
  const r = await bling.registrarPedidoNoBling(p);
  console.log('Resultado:', JSON.stringify(r));
  if (!r.ok) process.exit(1);
  const ver = await bling.chamar('GET', '/pedidos/vendas/' + r.bling_id);
  console.log('Conferido no Bling: numero', ver.data.numero, '| numeroLoja', ver.data.numeroLoja, '| idLoja', ver.data.loja.id, '| total', ver.data.total, '| situacao', JSON.stringify(ver.data.situacao));
  try { await bling.chamar('DELETE', '/pedidos/vendas/' + r.bling_id); console.log('Pedido de teste apagado.'); }
  catch (e) { console.log('ATENÇÃO: o app não tem escopo para apagar pedido. Cancelar/excluir à mão no Bling o pedido nº ' + ver.data.numero + ' (' + r.bling_id + ').'); }
  if (!jaExistia) { const c = await bling.chamar('GET', '/contatos?limite=1&criterio=1&numeroDocumento=' + CPF_TESTE); if (c.data[0]) { await bling.chamar('DELETE', '/contatos/' + c.data[0].id); console.log('Contato de teste apagado.'); } }
})().catch(e => { console.error('Falhou:', e.message); process.exit(1); });
