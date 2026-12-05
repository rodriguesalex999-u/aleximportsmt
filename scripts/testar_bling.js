/* Testa a ligação com o Bling SEM criar nada no Bling.
   Uso:
     node scripts/testar_bling.js            testes com Bling de mentira (fetch simulado), sem rede
     node scripts/testar_bling.js --leitura  além disso, 3 leituras (GET) reais: canal, forma de pagamento, contato inexistente
   Tokens são lidos do arquivo do cofre local e NUNCA são impressos. */
const fs = require('fs');
const ARQ = process.env.BLING_ENV_FILE || 'G:/Meu Drive/GERAL/CREDENCIAIS-SEGURAS/chaves/APIs/BLING-SITE-ALEX.env';
const bling = require('../api/_lib/bling.js');
let ok = 0, falhou = 0;
const t = (nome, cond, extra) => { if (cond) { ok++; console.log('  ok  ' + nome); } else { falhou++; console.log('  FALHOU  ' + nome, extra === undefined ? '' : extra); } };

const pedidoExemplo = {
  id: 'AI-TESTE1', itens: [{ id: 'relogio-x', nome: 'Relógio X', q: 2, preco_centavos: 28900 }],
  subtotal_centavos: 57800, frete: { servico: 3, nome: 'Jadlog .Package', preco_centavos: 2828, prazo_dias: 5 }, total_centavos: 60628,
  cliente: { nome: 'Maria da Silva', telefone: '65992000000', cpf: '52998224725', email: '' },
  endereco: { cep: '01310100', rua: 'Av Paulista', numero: '1000', complemento: '', bairro: 'Bela Vista', cidade: 'São Paulo', uf: 'SP' },
};
const ENV0 = { ...process.env };
function limpaEnv() { for (const k of Object.keys(process.env)) if (/^(BLING_|KV_REST|UPSTASH)/.test(k)) delete process.env[k]; bling._zerarMemoria(); }
const resp = (status, obj) => ({ ok: status < 400, status, text: async () => JSON.stringify(obj), json: async () => obj });

(async () => {
  console.log('Bling de mentira (sem rede):');
  const realFetch = global.fetch;

  // 1) corpo do pedido
  limpaEnv();
  const corpo = bling.montarPedido(pedidoExemplo, 111);
  t('canal do site (idLoja 203576964)', corpo.loja.id === 203576964);
  t('numeroLoja = número AI do pedido', corpo.numeroLoja === 'AI-TESTE1');
  { const { resolverItens } = require('../api/_lib/catalogo.js'); const g = resolverItens([{ id: 'garrafa-termica-1-litro-para-cafe-e-cha', q: 1 }]).itens[0];
    t('item do catálogo leva o código do Bling (EAN)', g.codigo === '7896947232887' && g.bling_id > 0, g.codigo);
    t('pedido no Bling usa o código do produto', bling.montarPedido({ ...pedidoExemplo, itens: [{ ...g, preco_centavos: g.preco_centavos }] }, 111).itens[0].codigo === '7896947232887' && bling.montarPedido({ ...pedidoExemplo, itens: [g] }, 111).itens[0].produto.id === g.bling_id); }
  t('item com valor em reais e quantidade', corpo.itens[0].valor === 289 && corpo.itens[0].quantidade === 2);
  t('parcela = total (produtos + frete)', corpo.parcelas[0].valor === 606.28 && Math.abs(corpo.itens[0].valor * 2 + corpo.transporte.frete - corpo.parcelas[0].valor) < 0.005);
  t('frete e etiqueta de entrega', corpo.transporte.frete === 28.28 && corpo.transporte.etiqueta.cep === '01310100');
  t('contato por id', corpo.contato.id === 111 && /^\d{4}-\d\d-\d\d$/.test(corpo.data));

  // 2) fluxo feliz com cofre simulado e token vencido -> renova -> grava
  limpaEnv();
  Object.assign(process.env, { BLING_CLIENT_ID: 'cid', BLING_CLIENT_SECRET: 'sec', BLING_ACCESS_TOKEN: 'velho', BLING_REFRESH_TOKEN: 'ref1', KV_REST_API_URL: 'https://kv.teste', KV_REST_API_TOKEN: 'k' });
  const cofre = new Map(); const chamadas = [];
  cofre.set('bling:tokens', JSON.stringify({ access: 'velho', refresh: 'ref1', expira_em: Date.now() - 1000 }));
  global.fetch = async (url, opt = {}) => {
    chamadas.push((opt.method || 'GET') + ' ' + url.replace('https://api.bling.com.br/Api/v3', ''));
    if (url === 'https://kv.teste') {
      const [c, k, v, nx] = JSON.parse(opt.body);
      if (c === 'GET') return resp(200, { result: cofre.get(k) || null });
      if (c === 'SET') { if (nx === 'NX' && cofre.has(k)) return resp(200, { result: null }); cofre.set(k, v); return resp(200, { result: 'OK' }); }
      if (c === 'DEL') { cofre.delete(k); return resp(200, { result: 1 }); }
    }
    if (url.endsWith('/oauth/token')) {
      t('renovação usa Basic client_id:secret e o refresh do cofre', opt.headers.Authorization === 'Basic ' + Buffer.from('cid:sec').toString('base64') && /refresh_token=ref1/.test(opt.body));
      return resp(200, { access_token: 'novo', refresh_token: 'ref2', expires_in: 21600 });
    }
    t('chamada usa o token novo', opt.headers.Authorization === 'Bearer novo');
    if (url.includes('/contatos?')) return resp(200, { data: [] });
    if (url.endsWith('/contatos')) return resp(201, { data: { id: 777 } });
    if (url.endsWith('/pedidos/vendas')) { const b = JSON.parse(opt.body); t('pedido enviado com o contato criado', b.contato.id === 777 && b.loja.id === 203576964); return resp(201, { data: { id: 999 } }); }
    return resp(404, {});
  };
  let r = await bling.registrarPedidoNoBling(pedidoExemplo);
  t('pedido registrado (id 999)', r.ok && r.bling_id === 999 && !r.nfe_id, r);
  t('refresh_token novo ficou no cofre', JSON.parse(cofre.get('bling:tokens')).refresh === 'ref2');
  t('trava de renovação liberada', !cofre.has('bling:renovando'));
  t('NF-e nunca é gerada pelo site', !chamadas.some(c => c.includes('gerar-nfe')));

  // 3) mesmo com BLING_GERAR_NFE=1 (variável antiga) NÃO gera NF-e; contato já existente; 401 no meio força renovação
  bling._zerarMemoria();
  process.env.BLING_GERAR_NFE = '1';
  cofre.set('bling:tokens', JSON.stringify({ access: 'a1', refresh: 'r1', expira_em: Date.now() + 3600e3 }));
  chamadas.length = 0; let primeiro = true;
  global.fetch = async (url, opt = {}) => {
    chamadas.push((opt.method || 'GET') + ' ' + url.replace('https://api.bling.com.br/Api/v3', ''));
    if (url === 'https://kv.teste') { const [c, k, v] = JSON.parse(opt.body); if (c === 'GET') return resp(200, { result: cofre.get(k) || null }); if (c === 'SET') { cofre.set(k, v); return resp(200, { result: 'OK' }); } return resp(200, { result: 1 }); }
    if (url.endsWith('/oauth/token')) return resp(200, { access_token: 'a2', refresh_token: 'r2', expires_in: 21600 });
    if (url.includes('/contatos?') && primeiro) { primeiro = false; return resp(401, { error: { type: 'invalid_token' } }); }
    if (url.includes('/contatos?')) return resp(200, { data: [{ id: 555 }] });
    if (url.endsWith('/pedidos/vendas')) { t('contato existente reaproveitado', JSON.parse(opt.body).contato.id === 555); return resp(201, { data: { id: 1000 } }); }
    if (url.endsWith('/gerar-nfe')) return resp(201, { data: { id: 2000 } });
    return resp(404, {});
  };
  r = await bling.registrarPedidoNoBling(pedidoExemplo);
  t('401 renova e repete; só o pedido, sem NF-e', r.ok && r.bling_id === 1000 && !r.nfe_id, r);
  t('ordem das chamadas', chamadas.filter(c => !c.includes('kv.teste')).join(' | ') === 'GET /contatos?limite=1&criterio=1&numeroDocumento=52998224725 | POST /oauth/token | GET /contatos?limite=1&criterio=1&numeroDocumento=52998224725 | POST /pedidos/vendas', chamadas);

  // 3b) cofre Vercel Blob (injetado): renova, grava, trava solta; outra instância espera o resultado
  bling._zerarMemoria(); limpaEnv();
  Object.assign(process.env, { BLING_CLIENT_ID: 'cid', BLING_CLIENT_SECRET: 'sec', BLING_ACCESS_TOKEN: 'velho', BLING_REFRESH_TOKEN: 'ref1' });
  let guardado = JSON.stringify({ access: 'v', refresh: 'rb1', expira_em: Date.now() - 1000 }), trava = false, regravou = 0;
  bling._injetarCofre({ ler: async () => guardado, gravar: async v => { guardado = v; regravou++; }, travar: async () => { if (trava) return false; trava = true; return true; }, soltar: async () => { trava = false; } });
  global.fetch = async (url, opt = {}) => {
    if (url.endsWith('/oauth/token')) { t('cofre Blob: renova com o refresh do cofre', /refresh_token=rb1/.test(opt.body)); return resp(200, { access_token: 'bn', refresh_token: 'rb2', expires_in: 21600 }); }
    if (url.includes('/contatos?')) return resp(200, { data: [{ id: 5 }] });
    if (url.endsWith('/pedidos/vendas')) { t('cofre Blob: pedido usa o token novo', opt.headers.Authorization === 'Bearer bn'); return resp(201, { data: { id: 3000 } }); }
    return resp(404, {});
  };
  r = await bling.registrarPedidoNoBling(pedidoExemplo);
  t('cofre Blob: pedido registrado', r.ok && r.bling_id === 3000, r);
  t('cofre Blob: refresh novo gravado e trava solta', JSON.parse(guardado).refresh === 'rb2' && regravou === 1 && trava === false);

  // 3c) rotina diária /api/bling-manter: só o agendamento chama; renova o token vencido e grava no cofre, sem devolver token
  { const manter = require('../api/bling-manter.js');
    const chamarRota = async headers => { const out = { headers: {} }; await manter({ headers }, { status: s => { out.status = s; }, setHeader: (k, v) => { out.headers[k] = v; }, end: b => { out.body = JSON.parse(b); } }); return out; };
    bling._zerarMemoria();
    guardado = JSON.stringify({ access: 'bn', refresh: 'rb2', expira_em: Date.now() - 1000 }); regravou = 0; let renovou = 0;
    bling._injetarCofre({ ler: async () => guardado, gravar: async v => { guardado = v; regravou++; }, travar: async () => { if (trava) return false; trava = true; return true; }, soltar: async () => { trava = false; } });
    global.fetch = async (url, opt = {}) => { if (url.endsWith('/oauth/token')) { renovou++; return resp(200, { access_token: 'cn', refresh_token: 'rb3', expires_in: 21600 }); } return resp(404, {}); };
    let o = await chamarRota({ 'user-agent': 'curl/8' });
    t('rotina diária: recusa quem não é o agendamento', o.status === 401 && renovou === 0);
    o = await chamarRota({ 'user-agent': 'vercel-cron/1.0' });
    t('rotina diária: renova o token vencido e grava o refresh novo', o.status === 200 && o.body.ok && renovou === 1 && JSON.parse(guardado).refresh === 'rb3' && regravou === 1 && trava === false, o);
    t('rotina diária: resposta não traz token', !JSON.stringify(o.body).includes('cn') && !JSON.stringify(o.body).includes('rb3'));
    o = await chamarRota({ 'user-agent': 'vercel-cron/1.0' });
    t('rotina diária: token ainda válido, não renova de novo', o.status === 200 && renovou === 1);
    process.env.CRON_SECRET = 'seg';
    o = await chamarRota({ 'user-agent': 'vercel-cron/1.0' });
    t('rotina diária: com CRON_SECRET exige o segredo', o.status === 401);
    o = await chamarRota({ authorization: 'Bearer seg' });
    t('rotina diária: com o segredo certo passa', o.status === 200);
    delete process.env.CRON_SECRET; }

  // 4) falha do Bling não derruba
  global.fetch = async (url) => url === 'https://kv.teste' ? resp(200, { result: cofre.get('bling:tokens') }) : resp(500, { error: { type: 'x', description: 'boom' } });
  r = await bling.registrarPedidoNoBling(pedidoExemplo);
  t('Bling fora do ar: devolve ok=false e NÃO lança', r.ok === false && /500/.test(r.motivo), r);

  // 5) sem configuração
  limpaEnv();
  r = await bling.registrarPedidoNoBling(pedidoExemplo);
  t('sem Bling configurado: ok=false, não lança', r.ok === false && r.motivo === 'nao_configurado');

  // 6) pedido.js de ponta a ponta com o Bling de mentira (precisa catálogo; Melhor Envios é simulado)
  global.fetch = realFetch; limpaEnv();

  if (process.argv.includes('--leitura')) {
    console.log('\nLeituras reais no Bling (GET, não cria nada):');
    const env = {};
    for (const l of fs.readFileSync(ARQ, 'utf8').split(/\r?\n/)) { const m = l.match(/^([A-Z_]+)=(.*)$/); if (m) env[m[1]] = m[2].trim(); }
    process.env.BLING_ACCESS_TOKEN = env.BLING_ACCESS_TOKEN; process.env.BLING_REFRESH_TOKEN = env.BLING_REFRESH_TOKEN;
    // sem client_id/secret de propósito: se o token vencer, NÃO renova (renovar troca o refresh_token e o arquivo do cofre ficaria velho)
    bling._zerarMemoria();
    const canal = await bling.chamar('GET', '/pedidos/vendas?limite=1&idLoja=203576964');
    t('token vale e o canal 203576964 tem pedidos', Array.isArray(canal.data) && canal.data[0] && canal.data[0].loja.id === 203576964);
    const fp = await bling.chamar('GET', '/formas-pagamentos?limite=50');
    t('forma de pagamento 1312156 existe e está ativa', fp.data.some(f => f.id === 1312156 && f.situacao === 1));
    const c = await bling.chamar('GET', '/contatos?limite=1&criterio=1&numeroDocumento=52998224725');
    t('busca de contato por CPF responde (lista)', Array.isArray(c.data), c);
  }
  console.log(`\n${ok} ok, ${falhou} falharam`);
  process.exit(falhou ? 1 : 0);
})().catch(e => { console.error('erro no teste:', e); process.exit(1); });
