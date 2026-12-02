/* GET /api/cep?cep=78015140  -> endereço pelo ViaCEP (grátis). Só para preencher o formulário. */
const { responder, tratar, soDigitos } = require('./_lib/http.js');
const { erro } = require('./_lib/catalogo.js');

module.exports = async function handler(req, res) {
  try {
    const cep = soDigitos(req.query && req.query.cep);
    if (cep.length !== 8) throw erro('CEP inválido');
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 6000);
    let d;
    try {
      const r = await fetch('https://viacep.com.br/ws/' + cep + '/json/', { signal: ctrl.signal });
      d = await r.json();
    } catch (e) { throw erro('Não consegui buscar o CEP agora. Preencha o endereço à mão.', 502); }
    finally { clearTimeout(t); }
    if (!d || d.erro) throw erro('CEP não encontrado', 404);
    return responder(res, 200, { ok: true, cep, rua: d.logradouro || '', bairro: d.bairro || '', cidade: d.localidade || '', uf: d.uf || '' });
  } catch (e) { return tratar(res, e); }
};
