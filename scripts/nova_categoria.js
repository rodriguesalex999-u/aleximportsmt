/* Cria uma categoria nova no catálogo.
   Uso:  node scripts/nova_categoria.js "Garrafa Térmica" "🧊"
   Gera o id (garrafa-termica), grava em catalogo.json e roda o gerador.
   A categoria só aparece no site quando tiver ao menos 1 produto. */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const nome = (process.argv[2] || '').trim();
const icone = (process.argv[3] || '🛍️').trim();
if (!nome) { console.error('Uso: node scripts/nova_categoria.js "Nome da categoria" "ícone"'); process.exit(1); }
const id = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const arq = path.join(__dirname, '..', 'catalogo.json');
const cat = JSON.parse(fs.readFileSync(arq, 'utf8'));
if (cat.categorias.some(c => c.id === id)) { console.log('Já existe: ' + id); process.exit(0); }
cat.categorias.push({ id, nome, icone });
fs.writeFileSync(arq, JSON.stringify(cat, null, 2) + '\n');
execFileSync(process.execPath, [path.join(__dirname, 'gerar_catalogo.js')], { stdio: 'inherit' });
console.log('Categoria criada: ' + id + ' (link: /c/' + id + ')');
