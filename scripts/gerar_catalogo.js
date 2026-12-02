/* Gera catalogo.js (o que o navegador lê) a partir de catalogo.json (a fonte única).
   O servidor (api/) lê o catalogo.json; o site lê o catalogo.js. Rode depois de mexer no catálogo:
       node scripts/gerar_catalogo.js
   Também valida o catálogo e para com erro se algo estiver errado. */
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..');
const cat = JSON.parse(fs.readFileSync(path.join(raiz, 'catalogo.json'), 'utf8'));

const erros = [];
const ids = new Set(), catIds = new Set();
for (const c of cat.categorias) {
  if (!/^[a-z0-9-]+$/.test(c.id || '')) erros.push('categoria com id inválido: ' + c.id);
  if (catIds.has(c.id)) erros.push('categoria repetida: ' + c.id);
  catIds.add(c.id);
  if (!c.nome) erros.push('categoria sem nome: ' + c.id);
}
for (const p of cat.produtos) {
  const q = 'produto ' + p.id + ': ';
  if (!/^[a-z0-9-]+$/.test(p.id || '')) erros.push(q + 'id inválido');
  if (ids.has(p.id)) erros.push(q + 'id repetido');
  ids.add(p.id);
  if (!catIds.has(p.categoria)) erros.push(q + 'categoria não existe: ' + p.categoria);
  if (!(p.preco > 0 && p.preco < 100000)) erros.push(q + 'preço inválido');
  if (!p.nome) erros.push(q + 'sem nome');
  if (p.bling_id !== undefined && !(Number.isInteger(p.bling_id) && p.bling_id > 0)) erros.push(q + 'bling_id inválido');
  if (p.codigo !== undefined && !/^[A-Za-z0-9._-]{1,60}$/.test(String(p.codigo))) erros.push(q + 'código (Bling) inválido');
  if (!Array.isArray(p.imagens) || !p.imagens.length) erros.push(q + 'sem imagens');
  for (const f of p.imagens || []) if (!fs.existsSync(path.join(raiz, 'imagens', f))) erros.push(q + 'imagem não existe: ' + f);
  if (p.video && !fs.existsSync(path.join(raiz, 'videos', p.video))) erros.push(q + 'vídeo não existe: ' + p.video);
  if (!(p.peso > 0 && p.peso <= 30)) erros.push(q + 'peso (kg) inválido');
  for (const k of ['comprimento', 'largura', 'altura']) if (!(p[k] >= 1 && p[k] <= 100)) erros.push(q + k + ' (cm) inválido');
  if (/<[a-z][^>]*>/i.test(JSON.stringify([p.nome, p.descricao, p.destaques, p.selo]))) erros.push(q + 'tem tag HTML no texto');
}
if (erros.length) { console.error('CATÁLOGO COM ERRO:\n- ' + erros.join('\n- ')); process.exit(1); }

const js = '/* GERADO por scripts/gerar_catalogo.js a partir de catalogo.json. Não edite à mão. */\n' +
  'window.CATALOGO = ' + JSON.stringify(cat) + ';\n';
fs.writeFileSync(path.join(raiz, 'catalogo.js'), js);
console.log('ok: ' + cat.categorias.length + ' categorias, ' + cat.produtos.length + ' produtos -> catalogo.js');
