/* Pequenos utilitários comuns das rotas. */
function responder(res, status, obj) {
  res.status(status);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(obj));
}

function tratar(res, e) {
  if (e && e.status) return responder(res, e.status, { ok: false, erro: e.message });
  console.error('erro inesperado:', e && e.message);
  return responder(res, 500, { ok: false, erro: 'Erro interno. Tente de novo ou fale pelo WhatsApp.' });
}

const soDigitos = s => String(s == null ? '' : s).replace(/\D/g, '');
const limpa = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

function lerCorpo(req) {
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = null; } }
  return b && typeof b === 'object' ? b : {};
}

function cpfValido(c) {
  c = soDigitos(c);
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  for (const t of [9, 10]) {
    let s = 0;
    for (let i = 0; i < t; i++) s += Number(c[i]) * (t + 1 - i);
    const d = ((s * 10) % 11) % 10;
    if (d !== Number(c[t])) return false;
  }
  return true;
}

module.exports = { responder, tratar, soDigitos, limpa, lerCorpo, cpfValido };
