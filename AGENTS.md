# AGENTS.md — SITE ALEX IMPORTS MT

> **Este arquivo é a fonte única de verdade da infraestrutura deste projeto.**
> Ele documenta onde o site está hospedado, como publicar, e o que fazer quando algo mudar.

---

## ⚠️ REGRA OBRIGATÓRIA DE ATUALIZAÇÃO DESTE ARQUIVO

**Este arquivo se auto-atualiza. É responsabilidade de qualquer inteligência artificial
(ou pessoa) que trabalhe neste projeto manter este arquivo sincronizado com a realidade.**

### Quando atualizar este arquivo

Atualize este arquivo **na mesma alteração** em que a infraestrutura mudar. Ou seja, se você:

- mudar de provedor de hospedagem, CDN, repositório ou domínio → atualize a seção correspondente;
- criar/renomear repositório, projeto, branch ou pasta de deploy → atualize;
- alterar nameservers, registros DNS, endereço de e-mail, telefone ou WhatsApp → atualize;
- adicionar/remover variáveis de ambiente, secrets, integrações ou serviços externos → atualize;
- criar novos comandos de build, deploy, preview ou validação → atualize;
- desativar um serviço, remover um domínio, encerrar um plano → atualize e marque como `DESATIVADO`;
- adicionar um novo passo obrigatório de publicação → atualize o fluxo de deploy.

### Como atualizar

1. Edite **apenas as seções afetadas** deste arquivo — não reescreva o documento inteiro.
2. Mantenha o formato e a estrutura existentes (tabelas, blocos de código, listas).
3. Se um serviço for desativado, **não apague o registro**: marque como `DESATIVADO` e mantenha a
   data e o motivo. Isso evita que alguém tente usar um serviço morto.
4. Se algo novo for criado (serviço, domínio, repositório, credencial), adicione-o na seção
   "Infraestrutura" **e** referencie-o no fluxo de deploy correspondente.
5. Ao final da alteração, confira que nenhum caminho, URL, ID ou comando ficou obsoleto.

### Checklist de consistência (rodar antes de considerar a tarefa concluída)

- [ ] Todos os repositórios/projetos citados existem e estão acessíveis?
- [ ] O domínio citado no arquivo é o mesmo que está em produção?
- [ ] Os nameservers registrados aqui são os que estão realmente configurados no Registro.br?
- [ ] O fluxo de deploy descrito funciona do zero (clone → build → deploy)?
- [ ] Nenhum segredo (senha, token, chave privada) foi escrito neste arquivo?

> **Regra de privacidade:** este arquivo é versionado no Git e pode ser público.
> **Nunca** escreva senhas, tokens, chaves de API, cookies ou documentos pessoais completos.
> Use apenas identificadores públicos (IDs de usuário, URLs, nomes de repositório) e
> ponteiros estáveis (ex.: "credencial guardada no gerenciador de senhas do titular").

---

## 1. Resumo do projeto

| Item | Valor |
|---|---|
| Nome do projeto | SITE ALEX IMPORTS MT |
| Empresa | Alex Imports MT |
| Tipo | Loja online multiprodutos estática (HTML + CSS + JS em arquivo único) — desde 01/11/2026 |
| Finalidade | Vitrine de produtos estilo AliExpress, sem login; pedido finalizado pelo WhatsApp (pagamento online: futuro) |
| Workspace local | `G:\Meu Drive\GERAL\SITE ALEX IMPORTS MT` (Google Drive) — antes: `C:\Users\rodri\OneDrive\Documents\SITE ALEX IMPORTS MT` |
| Repositório Git | `https://github.com/rodriguesalex999-u/aleximportsmt` |
| Deploy | Vercel (projeto `aleximportsmt`) |
| Domínio de produção | `https://aleximportsmt.com.br` |
| Contato principal | WhatsApp (65) 9294-2810 → `https://wa.me/556592942810` |

---

## 2. Infraestrutura

### 2.1 Registro de domínio — Registro.br (NIC.br)

| Item | Valor |
|---|---|
| Domínio | `aleximportsmt.com.br` |
| Registrador | Registro.br / NIC.br — `https://registro.br/` |
| Painel | `https://registro.br/painel/` |
| ID de usuário (código) | `ARFME44` |
| E-mail do cadastro | `rodriguesalex999@gmail.com` |
| Titular | Alex Rodrigues Fernandes de Melo (CPF `***.762.041-**`) |
| Status | Publicado / ativo |
| Expiração | 19/10/2027 |
| Nameservers **atuais** | `orbit.dns-parking.com`, `horizon.dns-parking.com` (Hostinger — DNS de parking) |
| Nameservers **alvo (Vercel)** | `ns1.vercel-dns.com`, `ns2.vercel-dns.com` |

**Como alterar nameservers (procedimento validado):**

1. Entrar em `https://registro.br/painel/` (login: código de usuário `ARFME44` + senha).
2. Menu **Painel → Domínios → "administrar aleximportsmt.com.br"**.
3. Aba **DNS / Nameservers** → substituir os 2 nameservers atuais pelos da Vercel.
4. Salvar e aguardar a propagação (pode levar até 24h; costuma resolver em minutos).
5. Confirmar propagação: `nslookup -type=NS aleximportsmt.com.br` (deve retornar `ns1/ns2.vercel-dns.com`).

**Recuperação de senha do Registro.br (se necessário):**

- Na tela de login, campo "Código, CPF, CNPJ, ou domínio" → digitar `ARFME44`.
- Link **"Não lembro ou não tenho a senha"** → resolve o desafio **"SOU HUMANO"** (CAPTCHA de imagem,
  precisa ser resolvido por uma pessoa) → clicar em **ENVIAR LEMBRETE**.
- O lembrete chega em `rodriguesalex999@gmail.com`.
- Se não houver mais acesso ao e-mail: procedimento de **reabilitação de conta** em
  `https://registro.br/ajuda/procedimentos-administrativos/alteracao-do-email/`
  (exige assinatura eletrônica gov.br + documento oficial com CPF; envio para `doc@registro.br`;
  análise em até 2 dias úteis).

### 2.2 GitHub — repositório e código

| Item | Valor |
|---|---|
| Conta | `rodriguesalex999-u` — `https://github.com/rodriguesalex999-u` |
| Repositório do site | `https://github.com/rodriguesalex999-u/aleximportsmt` |
| Branch de produção | `main` |
| Visibilidade | Pública |
| Autenticação | GitHub CLI (`gh`) autenticado no perfil `rodriguesalex999-u` |

**Comandos verificados:**

```bash
gh auth status
gh repo create aleximportsmt --public --source=. --remote=origin --push
git push origin main
```

### 2.3 Vercel — hospedagem e CDN

| Item | Valor |
|---|---|
| Conta | `rodriguesalex999-us` — `https://vercel.com/rodriguesalex999-us-projects` |
| Projeto | `aleximportsmt` |
| Dashboard | `https://vercel.com/rodriguesalex999-us-projects` |
| Integração | Repositório GitHub conectado (deploy automático a cada push em `main`) |
| Domínio no projeto | `aleximportsmt.com.br` (Settings → Domains) |
| Plano | Hobby (gratuito) — custo do domínio é o único |
| Agendamento (Cron Jobs) | `/api/bling-manter` todo dia 11h UTC (07h Cuiabá): mantém vivo o token do Bling (ver `PROJETO.md` seção 8). Definido em `vercel.json` → `crons` |

**Fluxo de publicação (deploy automático):**

```
git push origin main  →  Vercel detecta o push  →  build  →  produção em aleximportsmt.com.br
```

**Publicar manualmente (quando o auto-deploy falhar):**

```bash
npx vercel --prod --yes
```

### 2.4 Cloudflare R2 — fotos e vídeos dos produtos

| Item | Valor |
|---|---|
| Conta | Cloudflare do titular (`rodriguesalex999@gmail.com`) |
| Bucket | `alex-imports-mt` (criado em 01/11/2026; separado do bucket `etevalda`) |
| Pastas | `imagens/` (WebP 1080×1080) e `videos/` (MP4 720×720) |
| Plano | Gratuito: 10 GB, 1 milhão de envios e 10 milhões de leituras/mês, sem custo de tráfego |
| Link público | **PENDENTE** — o titular precisa clicar em Settings → Public Development URL → Enable |

Enquanto o link público não estiver ativo, as mídias são servidas pela Vercel (pastas
`imagens/` e `videos/` do repositório). Depois de ativar: trocar `IMG_BASE` e `VIDEO_BASE`
no `index.html` pelo endereço `https://pub-XXXX.r2.dev/...`.

### 2.5 Hostinger — hPanel (serviço em desativação)

| Item | Valor |
|---|---|
| Painel | `https://hpanel.hostinger.com/` |
| Situação | **DESATIVADO** — plano Business Web Hosting expirado em 20/10/2026 |
| Sites no plano | `aleximportsmt.com.br`, `blue-beaver-675596.hostingersite.com`, `etevaldajoias.com` |
| Pedido pendente | Reativação Business Web Hosting 1 ano — **R$ 623,88** — **NÃO PAGAR** (criado por engano) |
| Link do pedido | `https://payments.hostinger.com/pay/f5b6dc12-e823-4785-97e7-202b597dbb41` |
| `etevaldajoias.com` | Expirado em 20/10/2026. **Não existe remoção manual** no hPanel; o Agente Hostinger confirmou que a remoção ocorre automaticamente ao fim do ciclo de expiração. Requer ticket para forçar. |

**Motivo da desativação:** o site passa a ser hospedado na Vercel (custo mínimo: apenas o domínio).
O DNS no Registro.br é migrado para `ns1/ns2.vercel-dns.com`, tornando o hPanel desnecessário.

> **Ação pendente:** abrir ticket no Agente Hostinger solicitando a remoção definitiva dos sites
> e o cancelamento do pedido de R$ 623,88. **Status: ainda não aberto** — usuário precisa acessar hPanel e solicitar via Agente Hostinger.
> **Nota 28/10/2026:** site corrigido (imagem removida, pronta entrega no Brasil); deploy Vercel feito (`aleximportsmt.vercel.app`); nameservers ainda precisam ser alterados no Registro.br; domínio `.com.br` ainda precisa ser adicionado no Vercel.

---

## 3. Estrutura do projeto

```
SITE ALEX IMPORTS MT/
├── AGENTS.md          ← este arquivo (infraestrutura; manter atualizado)
├── PROJETO.md         ← design aprovado, como cadastrar produto, padrão de fotos e vídeos
├── index.html         ← loja completa: HTML + CSS + JS + catálogo (PRODUTOS/CATEGORIAS)
├── vercel.json        ← links /c/<categoria> e /p/<produto> + cache das mídias
├── imagens/           ← fotos dos produtos (WebP 1080×1080)
├── videos/            ← vídeos dos produtos (MP4 720×720, leves)
└── .git/              ← repositório Git (remote: origin → GitHub)
```

**Decisão de arquitetura:** o site é um **arquivo HTML único** (`index.html`) com CSS e JS
embutidos. Isso mantém o deploy trivial (a Vercel serve o arquivo estático diretamente),
sem build step, sem dependências e sem risco de bundle quebrado.

---

## 4. Conteúdo do site

| Elemento | Valor |
|---|---|
| Nome exibido | Alex Imports MT |
| Seção de contato | **Fale Conosco** |
| WhatsApp | (65) 9294-2810 |
| Link WhatsApp | `https://wa.me/556592942810` |
| Link WhatsApp com mensagem | `https://wa.me/556592942810?text=Olá!%20Gostaria%20de%20um%20orçamento.` |
| Idioma | Português (pt-BR) |
| Paleta | Azul-marinho `#0b1f3a` + laranja `#ff6a00` (fundo `#f4f5f7`) — antes: escuro dourado (DESATIVADO em 01/11/2026) |
| Fontes | Google Fonts — `Outfit` |
| Links de categoria | `https://aleximportsmt.com.br/c/<categoria>` (ex.: `/c/relogio-masculino`, `/c/junta-motor`) |
| Links de produto | `https://aleximportsmt.com.br/p/<id-do-produto>` |
| Pedido | Carrinho → "Finalizar pelo WhatsApp" (mensagem com itens e total) |

---

## 5. Fluxo de deploy (passo a passo)

```bash
# 1. Conferir o que mudou
git status
git diff

# 2. Versionar
git add -A
git commit -m "descrição da mudança"

# 3. Publicar (dispara o deploy automático na Vercel)
git push origin main

# 4. Verificar
#    - build na Vercel: https://vercel.com/rodriguesalex999-us-projects
#    - site no ar:      https://aleximportsmt.com.br
```

**Validação local (opcional, sem servidor):** abrir `index.html` direto no navegador ou:

```bash
npx serve .          # http://localhost:3000
```

---

## 6. Checklist de publicação

- [ ] `index.html` abre sem erro no console do navegador
- [ ] Layout responsivo em 360px, 768px e 1440px
- [ ] "Finalizar pelo WhatsApp" abre `wa.me/556592942810` com o pedido escrito
- [ ] Links `/c/...` e `/p/...` abrem a categoria/produto certo; botão Voltar do celular fecha o produto
- [ ] Vídeo do produto toca sozinho (sem som) e as fotos deslizam no celular
- [ ] `git status` limpo após commit
- [ ] Push para `main` feito
- [ ] Deploy verde na Vercel
- [ ] `https://aleximportsmt.com.br` respondendo com o novo conteúdo
- [ ] **Este `AGENTS.md` atualizado** com qualquer mudança de infraestrutura

---

## 7. Registro de alterações da infraestrutura

| Data | Alteração | Detalhe |
|---|---|---|
| 27/10/2026 | Criação do projeto | Site criado do zero; infraestrutura mapeada (Registro.br, GitHub, Vercel, Hostinger) |
| 27/10/2026 | Login no Registro.br | Acesso ao painel `ARFME44` recuperado com sucesso pelo titular |
| 27/10/2026 | Nameservers | Planejado: `orbit/horizon.dns-parking.com` → `ns1/ns2.vercel-dns.com` |
| 28/10/2026 | Vercel — domínio adicionado | `aleximportsmt.com.br` adicionado ao projeto Vercel; nameservers ainda precisam ser alterados no Registro.br |
| 28/10/2026 | Registro.br — nameservers alterados | `orbit/horizon.dns-parking.com` → `ns1.vercel-dns.com` / `ns2.vercel-dns.com`; confirmado e salvo |
| 28/10/2026 | SAC UOL — chamado aberto | Mensagem enviada via campo de busca SAC (sac.uol.com.br): solicitação de cancelamento contrato UOL Oferta Visitante (ativo 28/09/2016), reembolso, remoção cartão vinculado, explicações; chat/chamado requerem interação; nenhum débito visível no SAC |
| 28/10/2026 | Hostinger — chamado enviado | Mensagem enviada ao Agente Hostinger solicitando remoção do site + cancelamento do pedido R$ 623,88 |
| 28/10/2026 | Site HTML criado | `index.html` elegante (Playfair + Inter, tema escuro dourado, Fale Conosco + WhatsApp 65 9294-2810) |
| 01/11/2026 | Site vira loja multiprodutos | Novo `index.html` (estilo AliExpress, azul-marinho/laranja), `vercel.json` com links `/c/` e `/p/`, pastas `imagens/` e `videos/`, `PROJETO.md`. Workspace local passa a ser `G:\Meu Drive\GERAL\SITE ALEX IMPORTS MT` |
| 01/11/2026 | Cloudflare R2 | Bucket `alex-imports-mt` criado para fotos e vídeos; link público ainda pendente |
| 05/12/2026 | Vercel Cron Jobs | Novo agendamento diário `/api/bling-manter` renova o token do Bling mesmo sem pedidos (o refresh_token do Bling morre em 30 dias sem renovar) |

---

## 8. Notas e ressalvas

- **Vercel Hobby** permite apenas projetos pessoais/comerciais sem fins lucrativos amplos e
  impõe limite de 100 builds/dia. Para este site estático, o limite nunca é approached.
- **SSL/HTTPS** na Vercel é automático e gratuito (Let's Encrypt), emitido assim que os
  nameservers propagam.
- **Não pagar** o pedido de R$ 623,88 da Hostinger — ele foi criado por engano via Agente Hostinger.
- **Não usar** `etevaldajoias.com` em nenhum link, e-mail ou material de marketing: o domínio está
  expirado e em processo de remoção.
- **Credenciais:** nenhuma senha, token ou chave está neste arquivo. GitHub usa `gh auth`;
  Vercel usa a sessão já autenticada no navegador; Registro.br usa o código `ARFME44` + senha
  guardada no gerenciador de senhas do titular.
