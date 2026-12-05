/* Ligação com o Bling (API v3). Só roda no servidor (função da Vercel). Nada daqui vai para o navegador.

   Variáveis de ambiente da Vercel (nomes; os valores ficam só no cofre e na Vercel):
     BLING_CLIENT_ID, BLING_CLIENT_SECRET   app privado "Site Alex Imports MT"
     BLING_ACCESS_TOKEN, BLING_REFRESH_TOKEN  tokens iniciais (semente)
     BLING_CANAL_IDLOJA   id do canal "Loja Alex Imports MT" (padrão 203576964)
     BLING_FORMA_PAGAMENTO_ID  forma de pagamento da parcela (padrão 1312156 = "Conta a receber/pagar")
     NF-e: NUNCA é gerada pelo site (ordem do Alex, 02/12/2026). O pedido entra no Bling e o Alex decide a nota lá.
     BLOB_READ_WRITE_TOKEN  (Vercel Blob privado, vem na conta da Vercel) OU KV_REST_API_URL + KV_REST_API_TOKEN
                          (Redis REST): cofre onde os tokens renovados ficam guardados.

   Por que precisa do cofre: o Bling troca o refresh_token a cada renovação (o antigo morre). Variável de
   ambiente da Vercel não muda sozinha, então sem o cofre o pedido para de entrar no Bling depois da
   primeira renovação (a cada 6 h). Sem cofre, o código ainda tenta com os tokens da variável e avisa no log. */
const API = 'https://api.bling.com.br/Api/v3';
const MARGEM_MS = 5 * 60 * 1000;

let memoria = null; // { access, refresh, expira_em } da instância quente

const dorme = ms => new Promise(r => setTimeout(r, ms));
function erroBling(msg, extra) { const e = new Error(msg); e.bling = true; if (extra) Object.assign(e, extra); return e; }

/* ---------- cofre dos tokens ----------
   Duas opções, sem conta nova: (1) Vercel Blob privado, que já vem na conta da Vercel (variável
   BLOB_READ_WRITE_TOKEN, criada ao ligar o Blob ao projeto); (2) Redis REST (Upstash / Vercel KV). */
const ARQ_TOKENS = 'bling/tokens.json', ARQ_TRAVA = 'bling/trava.json';
let cofreInjetado = null; // só para teste

function redisConfig() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url: url.replace(/\/$/, ''), token } : null;
}
async function redis(cmd) {
  const c = redisConfig();
  const r = await fetch(c.url, { method: 'POST', headers: { Authorization: 'Bearer ' + c.token, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j || j.error) throw erroBling('Cofre de tokens indisponível');
  return j.result;
}
function cofreRedis() {
  return {
    ler: () => redis(['GET', 'bling:tokens']),
    gravar: v => redis(['SET', 'bling:tokens', v]),
    travar: async () => (await redis(['SET', 'bling:renovando', '1', 'NX', 'EX', '30'])) === 'OK',
    soltar: () => redis(['DEL', 'bling:renovando']),
  };
}
function cofreBlob() {
  const sdk = () => import('@vercel/blob');
  return {
    async ler() {
      const { get } = await sdk();
      const r = await get(ARQ_TOKENS, { access: 'private', useCache: false });
      if (!r || r.statusCode !== 200 || !r.stream) return null;
      return await new Response(r.stream).text();
    },
    async gravar(v) {
      const { put } = await sdk();
      await put(ARQ_TOKENS, v, { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/json', cacheControlMaxAge: 60 });
    },
    async travar() { // cria a trava; se já existe e é velha (mais de 30 s), toma conta dela
      const { put, head } = await sdk();
      const agora = String(Date.now());
      try { await put(ARQ_TRAVA, agora, { access: 'private', allowOverwrite: false, addRandomSuffix: false, contentType: 'text/plain' }); return true; }
      catch (e) {
        try { const h = await head(ARQ_TRAVA); if (Date.now() - new Date(h.uploadedAt).getTime() > 30000) { await put(ARQ_TRAVA, agora, { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'text/plain' }); return true; } } catch { /* ignora */ }
        return false;
      }
    },
    async soltar() { const { del } = await sdk(); await del(ARQ_TRAVA); },
  };
}
function cofre() {
  if (cofreInjetado) return cofreInjetado;
  if (redisConfig()) return cofreRedis();
  if (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) return cofreBlob();
  return null;
}
async function lerCofre() {
  const v = await cofre().ler();
  if (!v) return null;
  try { const o = JSON.parse(v); return o && o.refresh ? o : null; } catch { return null; }
}
async function gravarCofre(t) { await cofre().gravar(JSON.stringify(t)); }

/* ---------- tokens ---------- */
async function tokensAtuais() {
  if (cofre()) {
    const c = await lerCofre();
    if (c) { memoria = c; return c; }
  }
  if (memoria) return memoria;
  const access = process.env.BLING_ACCESS_TOKEN, refresh = process.env.BLING_REFRESH_TOKEN;
  if (!access && !refresh) throw erroBling('Bling não configurado');
  memoria = { access: access || '', refresh: refresh || '', expira_em: Number(process.env.BLING_TOKEN_EXPIRA_EM) || 0 };
  return memoria;
}

async function renovar(antigo) {
  const id = process.env.BLING_CLIENT_ID, segredo = process.env.BLING_CLIENT_SECRET;
  if (!id || !segredo) throw erroBling('Bling não configurado (client)');
  const temCofre = !!cofre();
  let tinhaTrava = false;
  if (temCofre) {
    tinhaTrava = await cofre().travar();
    if (!tinhaTrava) { // outra instância está renovando: espera e lê o resultado dela
      for (let i = 0; i < 8; i++) {
        await dorme(1000);
        const c = await lerCofre();
        if (c && c.refresh !== antigo.refresh) { memoria = c; return c; }
      }
      throw erroBling('Renovação do token demorou');
    }
  }
  try {
    const atual = temCofre ? ((await lerCofre()) || antigo) : antigo; // pode já ter sido renovado
    if (atual.refresh !== antigo.refresh && atual.expira_em - Date.now() > MARGEM_MS) { memoria = atual; return atual; }
    const r = await fetch(API + '/oauth/token', {
      method: 'POST',
      headers: { Authorization: 'Basic ' + Buffer.from(id + ':' + segredo).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: atual.refresh }).toString(),
    });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j || !j.access_token) throw erroBling('Bling recusou renovar o token (status ' + r.status + ')', { status: r.status });
    const novo = { access: j.access_token, refresh: j.refresh_token || atual.refresh, expira_em: Date.now() + (Number(j.expires_in) || 21600) * 1000 };
    memoria = novo;
    if (temCofre) await gravarCofre(novo);
    else console.warn('BLING: token renovado SEM cofre; o refresh_token novo só vale nesta instância. Ligue o Vercel Blob ao projeto.');
    return novo;
  } finally {
    if (temCofre && tinhaTrava) { try { await cofre().soltar(); } catch { /* a trava expira sozinha em 30 s */ } }
  }
}

async function tokenValido() {
  let t = await tokensAtuais();
  if (!t.access || (t.expira_em && t.expira_em - Date.now() < MARGEM_MS)) t = await renovar(t);
  return t;
}

/* ---------- chamada à API ---------- */
async function chamar(metodo, caminho, corpo, tentativa = 0, jaRenovou = false) {
  const t = await tokenValido();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 7000);
  let r, texto;
  try {
    r = await fetch(API + caminho, {
      method: metodo, signal: ctrl.signal,
      headers: { Authorization: 'Bearer ' + t.access, Accept: 'application/json', ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
    texto = await r.text();
  } catch (e) { throw erroBling('Sem resposta do Bling'); } finally { clearTimeout(timer); }
  let j; try { j = texto ? JSON.parse(texto) : null; } catch { j = null; }
  if (r.status === 401 && !jaRenovou) { await renovar(t); return chamar(metodo, caminho, corpo, tentativa, true); }
  if (r.status === 429 && tentativa < 2) { await dorme(1200); return chamar(metodo, caminho, corpo, tentativa + 1, jaRenovou); }
  if (!r.ok) {
    const e = j && j.error ? j.error : {};
    const campos = Array.isArray(e.fields) ? e.fields.map(f => f.element || f.msg || '').filter(Boolean).slice(0, 5).join('; ') : '';
    throw erroBling(`Bling ${metodo} ${caminho.split('?')[0]} => ${r.status} ${e.type || ''} ${String(e.description || e.message || '').slice(0, 120)} ${campos}`.trim(), { status: r.status });
  }
  return j;
}

/* ---------- regras do pedido ---------- */
const hojeCuiaba = (dias = 0) => {
  const d = new Date(Date.now() + dias * 86400000);
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Cuiaba' }).format(d); // AAAA-MM-DD
};
const reais = c => Math.round(c) / 100;

async function acharOuCriarContato(cli, end) {
  // criterio=1 inclui contatos excluídos: o CPF de um contato excluído continua ocupado e impede criar outro
  const ach = await chamar('GET', '/contatos?limite=1&criterio=1&numeroDocumento=' + cli.cpf);
  if (ach && Array.isArray(ach.data) && ach.data[0] && ach.data[0].id) {
    const c = ach.data[0];
    if (c.situacao === 'E') await chamar('PATCH', '/contatos/' + c.id, { situacao: 'A' }); // reativa
    return c.id;
  }
  const novo = await chamar('POST', '/contatos', {
    nome: cli.nome, tipo: 'F', situacao: 'A', numeroDocumento: cli.cpf, indicadorIe: 9,
    celular: cli.telefone, ...(cli.email ? { email: cli.email } : {}),
    endereco: { geral: { endereco: end.rua, numero: end.numero, complemento: end.complemento || '', bairro: end.bairro, cep: end.cep, municipio: end.cidade, uf: end.uf } },
  });
  if (!novo || !novo.data || !novo.data.id) throw erroBling('Bling não devolveu o id do contato');
  return novo.data.id;
}

/* Monta o corpo do POST /pedidos/vendas (separado para poder testar sem rede). */
function montarPedido(p, contatoId) {
  const hoje = hojeCuiaba();
  const itens = p.itens.map(i => ({
    codigo: String(i.codigo || i.id).slice(0, 60), descricao: i.nome.slice(0, 120), unidade: 'Un',
    quantidade: i.q, valor: reais(i.preco_centavos),
    // com o id do produto o Bling liga o item ao cadastro (só com o código ele tenta cadastrar outro e dá erro 'código já existe')
    ...(i.bling_id ? { produto: { id: Number(i.bling_id) } } : {}),
  }));
  return {
    numeroLoja: p.id, data: hoje, dataSaida: hoje, dataPrevista: hojeCuiaba(p.frete.prazo_dias || 0),
    contato: { id: contatoId },
    loja: { id: Number(process.env.BLING_CANAL_IDLOJA) || 203576964 },
    itens,
    parcelas: [{ dataVencimento: hoje, valor: reais(p.total_centavos), formaPagamento: { id: Number(process.env.BLING_FORMA_PAGAMENTO_ID) || 1312156 }, observacoes: 'Pagamento a combinar pelo WhatsApp (ainda não recebido)' }],
    transporte: {
      fretePorConta: 0, frete: reais(p.frete.preco_centavos), prazoEntrega: p.frete.prazo_dias || 0,
      contato: { nome: p.frete.nome.slice(0, 60) },
      etiqueta: { nome: p.cliente.nome, endereco: p.endereco.rua, numero: p.endereco.numero, complemento: p.endereco.complemento || '', municipio: p.endereco.cidade, uf: p.endereco.uf, cep: p.endereco.cep, bairro: p.endereco.bairro },
    },
    observacoes: `Pedido ${p.id} feito no site aleximportsmt.com.br`,
    observacoesInternas: `Site: ${p.id}. Frete: ${p.frete.nome} (serviço Melhor Envios ${p.frete.servico}). Pagamento ainda NÃO recebido: combinar pelo WhatsApp ${p.cliente.telefone}.`,
  };
}

/* Cria o pedido no canal do site. Devolve { ok, bling_id }. NUNCA lança: o cliente não pode
   perder o pedido por causa de uma falha do Bling (a mensagem do WhatsApp continua indo para a loja). */
async function registrarPedidoNoBling(p) {
  const r = { ok: false };
  try {
    if (!process.env.BLING_CLIENT_ID && !process.env.BLING_ACCESS_TOKEN) { r.motivo = 'nao_configurado'; return r; }
    const contatoId = await acharOuCriarContato(p.cliente, p.endereco);
    const ped = await chamar('POST', '/pedidos/vendas', montarPedido(p, contatoId));
    if (!ped || !ped.data || !ped.data.id) throw erroBling('Bling não devolveu o id do pedido');
    r.ok = true; r.bling_id = ped.data.id;
    console.log('BLING pedido', p.id, '->', r.bling_id);
  } catch (e) {
    r.motivo = String(e && e.message || e).slice(0, 300);
    console.error('BLING FALHOU', p.id, r.motivo);
  }
  return r;
}

module.exports = { registrarPedidoNoBling, // gerar-nfe de propósito NÃO existe aqui
  montarPedido, chamar, tokensAtuais, tokenValido, renovar, hojeCuiaba, _zerarMemoria: () => { memoria = null; cofreInjetado = null; }, _injetarCofre: c => { cofreInjetado = c; } };
