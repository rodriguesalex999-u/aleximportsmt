/* POST /api/pedido
   Recebe carrinho + dados do cliente + serviço de frete escolhido. O servidor:
     1. recalcula o preço dos produtos pelo catálogo (ignora qualquer preço vindo do navegador);
     2. recalcula o frete no Melhor Envios e confere o serviço escolhido;
     3. gera o número do pedido e a mensagem pronta para o WhatsApp da loja.
   Pagamento: ainda não existe (decisão do Alex, fica para depois): combinado com a loja pelo WhatsApp.
   Registro do pedido: cria o pedido no Bling pela API (api/_lib/bling.js). Falha no Bling não derruba o pedido. */
const crypto = require('crypto');
const { resolverItens, pacote, erro } = require('./_lib/catalogo.js');
const { cotar } = require('./_lib/melhorenvio.js');
const { responder, tratar, soDigitos, limpa, lerCorpo, cpfValido } = require('./_lib/http.js');
const { registrarPedidoNoBling } = require('./_lib/bling.js');

const WHATSAPP = '556592942810';
const ALFA = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
function novoId() {
  let s = '';
  for (const b of crypto.randomBytes(6)) s += ALFA[b % ALFA.length];
  return 'AI-' + s;
}
const brl = c => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');

/* Registro do pedido no Bling (canal "Loja Alex Imports MT"). Se o Bling falhar, o pedido do cliente
   continua valendo: a mensagem do WhatsApp vai para a loja com todos os dados. */
async function registrarPedido(pedido) {
  console.log('PEDIDO', JSON.stringify({ id: pedido.id, total_centavos: pedido.total_centavos, itens: pedido.itens.length }));
  return registrarPedidoNoBling(pedido);
}

module.exports = async function handler(req, res) {
  try {
    if (req.method !== 'POST') return responder(res, 405, { ok: false, erro: 'Use POST' });
    const b = lerCorpo(req);
    const c = b.cliente || {}, e = b.endereco || {};

    const nome = limpa(c.nome, 80);
    let tel = soDigitos(c.telefone); if (tel.length >= 12 && tel.startsWith('55')) tel = tel.slice(2);
    const cpf = soDigitos(c.cpf);
    const email = limpa(c.email, 100);
    if (nome.split(' ').filter(Boolean).length < 2) throw erro('Informe nome e sobrenome');
    if (tel.length < 10 || tel.length > 11) throw erro('Informe o WhatsApp com DDD');
    if (!cpfValido(cpf)) throw erro('CPF inválido');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw erro('E-mail inválido');

    const cep = soDigitos(e.cep);
    const rua = limpa(e.rua, 100), numero = limpa(e.numero, 12), compl = limpa(e.complemento, 60);
    const bairro = limpa(e.bairro, 60), cidade = limpa(e.cidade, 60), uf = limpa(e.uf, 2).toUpperCase();
    if (cep.length !== 8) throw erro('CEP inválido');
    if (!rua || !numero || !bairro || !cidade) throw erro('Preencha o endereço completo');
    if (!UFS.includes(uf)) throw erro('Estado (UF) inválido');

    const { itens, subtotal_centavos } = resolverItens(b.itens);
    const servico = Number(b.servico);
    if (!Number.isInteger(servico)) throw erro('Escolha a forma de envio');
    const opcoes = await cotar({ cepDestino: cep, pacote: pacote(itens), valorSegurado: subtotal_centavos / 100 });
    const frete = opcoes.find(o => o.servico === servico);
    if (!frete) throw erro('Essa opção de frete mudou. Calcule o frete de novo.', 409);

    const total_centavos = subtotal_centavos + frete.preco_centavos;
    const pedido = {
      id: novoId(), criado_em: new Date().toISOString(),
      itens, subtotal_centavos, frete: { servico: frete.servico, nome: frete.nome, preco_centavos: frete.preco_centavos, prazo_dias: frete.prazo_dias },
      total_centavos,
      cliente: { nome, telefone: tel, cpf, email },
      endereco: { cep, rua, numero, complemento: compl, bairro, cidade, uf },
    };
    const bling = await registrarPedido(pedido);

    const linhas = itens.map(i => `• ${i.q}x ${i.nome} — ${brl(i.preco_centavos * i.q)}`);
    const msg = [
      `Olá! Fiz o pedido ${pedido.id} no site Alex Imports MT:`, '',
      ...linhas, '',
      `Frete (${frete.nome}${frete.prazo_dias ? ', cerca de ' + frete.prazo_dias + ' dias úteis' : ''}): ${brl(frete.preco_centavos)}`,
      `Total: ${brl(total_centavos)}`, '',
      `Nome: ${nome}`, `CPF: ${cpf}`, `WhatsApp: ${tel}`,
      `Entrega: ${rua}, ${numero}${compl ? ' ' + compl : ''}, ${bairro}, ${cidade}/${uf}, CEP ${cep.slice(0, 5)}-${cep.slice(5)}`, '',
      'Como faço o pagamento?',
    ].join('\n');

    return responder(res, 200, {
      ok: true, pedido_id: pedido.id, registrado: !!bling.ok, subtotal_centavos, frete_centavos: frete.preco_centavos,
      total_centavos, frete_nome: frete.nome, prazo_dias: frete.prazo_dias,
      whatsapp_url: `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`,
    });
  } catch (err) { return tratar(res, err); }
};
