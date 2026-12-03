# 🃏 TrucoHub

Sistema web para jogadores de truco organizarem as próprias partidas, com contagem de pontos padronizada, registro de vitórias, histórico de partidas e ranking de jogadores e duplas.

---

## 1. CONTEXTO DO PROBLEMA E SOLUÇÃO

### 1.1. Problema

Em partidas e campeonatos informais de truco, a contagem de pontos e o acompanhamento do desempenho dos jogadores não seguem um padrão.

O registro das partidas e a apuração de estatísticas, como vitórias por jogador, desempenho das duplas e rankings, costumam ser feitos à mão ou em planilhas informais.

Sem padronização, fica difícil marcar partidas, acompanhar o histórico de cada jogador e saber quais jogadores e duplas têm o melhor desempenho.

### 1.2. Solução

O **TrucoHub** é um sistema web em que cada jogador cria a própria conta, adiciona amigos, forma duplas e marca partidas 2×2 (duplas) ou 1×1 (individual).

Durante a partida, o criador registra os pontos de cada mão (1, 3, 6, 9 ou 12) até um lado somar 12 pontos. O resultado entra automaticamente no desempenho dos jogadores e das duplas e no ranking.

Contas de Admin cuidam da moderação: banem, reativam e excluem jogadores e excluem partidas.

### 1.3. Funcionalidades (requisitos funcionais)

A especificação completa, com os casos de uso, está no [Documento de Requisitos](docs/requisitos/Documento_de_Requisitos_TrucoHub.pdf).

**Conta do Jogador**
- RF001 – Autenticar Jogador (login obrigatório para todas as funcionalidades)
- RF002 – Cadastrar Jogador
- RF003 – Consultar Jogador
- RF004 – Alterar Jogador
- RF005 – Excluir Jogador

**Amizade**
- RF006 – Enviar Pedido de Amizade
- RF007 – Responder Pedido de Amizade
- RF008 – Consultar Amigos

**Dupla**
- RF009 – Formar Dupla
- RF010 – Responder Convite de Dupla
- RF011 – Consultar Dupla

**Partida**
- RF012 – Criar Partida
- RF013 – Consultar Partida
- RF014 – Alterar Partida
- RF015 – Excluir Partida
- RF016 – Responder Convite de Partida
- RF023 – Entrar em Partida em Espera
- RF017 – Iniciar Partida
- RF018 – Registrar Pontos
- RF019 – Finalizar Partida

**Competitivo**
- RF020 – Consultar Desempenho do Jogador
- RF021 – Consultar Desempenho da Dupla
- RF022 – Exibir Ranking

**Administração**
- RF024 – Banir Jogador
- RF025 – Reativar Jogador

O CRUD de uma tabela é a conta do Jogador (RF002 a RF005). O CRUD de três tabelas é a Partida, com Dupla e Jogador (RF012 a RF015).

### 1.4. Requisitos não funcionais

| ID | Requisito |
|---|---|
| NF001 | Exibir todas as telas sem rolagem horizontal em larguras de 360 px a 1920 px. |
| NF002 | Botões e links com área clicável de no mínimo 44 × 44 px. |
| NF003 | Disponibilidade mínima de 99,0% do tempo em cada mês. |
| ~~NF004~~ | ~~Manter o placar e os lançamentos de uma partida em andamento após recarregar a página.~~ |
| NF005 | Exibir o conteúdo principal de cada tela em até 3 s (Lighthouse 12, conexão de 10 Mbps). |
| NF006 | Mostrar aos participantes cada lançamento de pontos em até 2 s. |
| NF007 | Expirar convites sem resposta entre 180 e 190 s após o envio. |
| NF008 | Guardar senhas apenas como hash scrypt (na API, com sessão via token assinado HMAC-SHA256). |
| NF009 | Trafegar os dados por HTTPS com TLS 1.2 ou superior. |
| NF010 | Encerrar a sessão após 30 minutos sem interação. |
| NF011 | Bloquear o login de um e-mail por 15 minutos após 5 senhas incorretas seguidas. |
| NF012 | Publicar o sistema no Netlify, em https://trucohub.netlify.app. |
| NF013 | Contraste de texto mínimo de 4,5:1 (WCAG 2.1, nível AA). |
| NF014 | Todos os textos da interface em português do Brasil (pt-BR). |
| NF015 | Funcionar no Chrome 120+, Firefox 120+ e Edge 120+, no Windows 10 ou superior. |
| NF016 | Funcionar no Safari 17+ (iOS 17+) e no Chrome 120+ (Android 12+). |

### 1.5. Protótipo

As 20 telas (Desktop e Mobile) estão no [Figma](https://www.figma.com/design/uCVdOtPQJ7I0i3izYB8LJE/TrucoHub---Identidade-Visual), com os fluxos de navegação. A relação entre cada tela e os requisitos que ela atende está no capítulo 4 do Documento de Requisitos.

---

## 2. INSTRUÇÕES PARA USO

Esta seção apresenta como acessar e usar o TrucoHub, para usuários que não participam do desenvolvimento.

### 2.1. Pré-requisitos

- Computador com Windows 10 ou superior e Google Chrome 120+, Mozilla Firefox 120+ ou Microsoft Edge 120+; **ou**
- Celular com iOS 17+ (Safari 17+) ou Android 12+ (Google Chrome 120+).
- Conexão com a internet.

### 2.2. Acesso e navegação

**Acessar o sistema**

1. Abra o site [TrucoHub](https://trucohub.netlify.app).
2. Clique em **Criar conta** e preencha nome, apelido, e-mail e senha (mínimo de 8 caracteres).
3. Depois, entre com o e-mail e a senha cadastrados.

**Primeiros passos**

1. Em **Amigos**, busque jogadores pelo nome ou apelido e envie pedidos de amizade.
2. Em **Duplas**, forme uma dupla com um amigo; ela vale depois que ele aceitar.
3. Em **Partidas**, crie uma partida 2×2 ou 1×1 e convide amigos, ou deixe a partida na lista de espera para qualquer jogador entrar.
4. Com todos confirmados, inicie a partida e registre os pontos de cada mão.
5. Acompanhe os resultados em **Ranking** e no seu **Perfil**.

---

## 3. INSTRUÇÕES PARA DEVS

Siga as instruções abaixo para preparar seu ambiente de desenvolvimento e contribuir com o TrucoHub.

### 3.1. Obter o código-fonte

Clone o repositório para sua máquina utilizando:

```bash
git clone https://github.com/BrunoGTB/TrucoHub
```

Entre no diretório do projeto:

```bash
cd TrucoHub
```

Alternativamente, é possível baixar o projeto em formato ZIP diretamente pelo GitHub e extrair os arquivos na máquina.

### 3.2. Instalação das dependências

Com o Node.js instalado, execute o comando abaixo no diretório do projeto:

```bash
npm install
```

Esse comando instalará as dependências declaradas no arquivo `package.json`.

### 3.3. Configuração do ambiente

Configure as variáveis de ambiente (por exemplo em `.env` local ou nas variáveis do Netlify):

- `BANCO_DADOS`: `memoria` (padrão local/testes) ou `firestore` (produção).
- `SESSAO_SEGREDO`: segredo usado para assinar tokens de sessão (`HMAC-SHA256`).
- `ADMIN_EMAIL` e `ADMIN_SENHA`: credenciais opcionais do administrador inicial no modo `memoria`.
- `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` e `FIREBASE_PRIVATE_KEY`: credenciais da conta de serviço do Firebase Admin quando `BANCO_DADOS=firestore` (com acesso direto ao cliente bloqueado em `firestore.rules`).

Não envie arquivos com credenciais ou informações sensíveis para o repositório público.

### 3.4. Execução do projeto

Para rodar o servidor localmente:

```bash
npm run dev
```

Para executar os testes unitários e de integração da API, a medição de cobertura e os testes de validação com Playwright:

```bash
npm test
npm run test:cobertura
npm run test:validacao
```

Após iniciar com `npm run dev` ou `npm start`, acesse pelo navegador a URL informada pelo servidor (padrão `http://localhost:3000`).

---

## 4. TECNOLOGIAS

As seguintes tecnologias foram definidas e utilizadas no desenvolvimento do TrucoHub:

| Tecnologia | Versão | Finalidade |
|---|---|---|
| HTML | 5 | Estruturação das 20 páginas web. |
| CSS | 3 | Estilização e apresentação da interface responsiva. |
| JavaScript | ES17 (ECMAScript 2026) | Lógica da interface, API e regras de negócio. |
| Node.js | >= 22.9 | Ambiente de execução JavaScript e executor nativo de testes (`node --test`). |
| Express | ^5.1.0 | Framework HTTP da API REST (`src/backend`). |
| Sessão própria (`scrypt` + `HMAC-SHA256`) | — | Hash de senhas, token de sessão no cabeçalho `X-Sessao-Token` e bloqueio após 5 falhas. |
| Cloud Firestore (`firebase-admin`) | ^13.0.0 | Banco de dados NoSQL em nuvem com regras em `firestore.rules`. |
| Playwright (`@playwright/test`) | ^1.65.2 | Testes de validação ponta a ponta no navegador e captura de evidências. |
| Netlify & `serverless-http` | ^3.2.0 | Hospedagem do front-end estático e publicação da API em Netlify Functions. |
| Figma | — | Prototipação das telas. |

---

## 5. ORGANIZAÇÃO DO PROJETO

O TrucoHub é organizado de maneira modular em camadas (rotas, controladores, serviços, repositórios, modelos e telas desacopladas), facilitando a manutenção, os testes automatizados e a evolução das funcionalidades.

### 5.1. Estrutura de pastas

```text
TrucoHub/
│
├── docs/
│   ├── backend/              # documentação das APIs (Jogador, Partida e módulos)
│   ├── deploy/               # deploy no Netlify com Firestore e variáveis de sessão/admin
│   ├── diagramas/            # classes, pacotes, sequência e implantação
│   └── requisitos/
│       └── Documento_de_Requisitos_TrucoHub.pdf
│
├── netlify/
│   └── functions/
│       └── api.mjs           # API Express publicada como Netlify Function
│
├── Padrões Adotados/
│   ├── Boas Práticas de Codificação.md
│   ├── Regras de Verificação e Analise de Requisitos.md
│   └── registros/
│       └── verificacao-2026-11-08.md
│
├── public/
│   └── assets/
│       ├── icons/            # ícones SVG da barra lateral e ações
│       └── images/           # logotipo do TrucoHub
│
├── src/
│   ├── backend/
│   │   ├── controllers/      # autenticacao, jogador, amizade, dupla, partida, competitivo, notificacao, admin
│   │   ├── errors/           # AppError
│   │   ├── middlewares/      # autenticar, tratar-erros
│   │   ├── models/           # jogador, amizade, dupla, partida, convite-partida, lancamento, notificacao
│   │   ├── repositories/     # versões -memoria e -firestore dos 7 modelos
│   │   ├── routes/           # módulos de rotas da API REST
│   │   ├── services/         # autenticacao, jogador, amizade, dupla, partida, jogo, competitivo, admin
│   │   ├── utils/            # senha (scrypt) e sessao (HMAC-SHA256)
│   │   ├── app.js
│   │   └── server.js
│   │
│   ├── config/               # ambiente.js, banco-dados.js, firebase.js
│   │
│   └── frontend/
│       ├── css/
│       │   └── style.css
│       ├── js/
│       │   ├── utils/        # api.js, tela.js, jogador-atual.js, layout.js
│       │   └── <20 scripts das telas>.js
│       └── pages/
│           └── <20 páginas HTML>.html
│
├── teste/
│   ├── capturas/             # 17 capturas de tela dos casos de validação (ct01 a ct17)
│   ├── analise-cobertura.md  # relatório de cobertura de testes (código de negócio)
│   └── casos-de-teste-validacao.md
│
├── tests/
│   ├── e2e/                  # testes de integração da API (6 suítes)
│   ├── unit/                 # testes unitários dos serviços (8 suítes)
│   └── validacao/            # testes de interface e fluxos no navegador com Playwright (5 specs)
│
├── .gitignore
├── firebase.json
├── firestore.rules
├── netlify.toml
├── package.json
├── playwright.config.js
└── README.md
```

### 5.2. Descrição dos diretórios

- **`docs/`**: documentação do projeto.
  - **`backend/`**: documentação da API e das telas (Jogador, Autenticação, Amizade, Dupla, Partida, Jogo, Ranking e Administração).
  - **`deploy/`**: como publicar o site e a API no Netlify com o Firestore e configurar sessão e administrador.
  - **`diagramas/`**: diagramas de classes, pacotes, sequência e implantação.
  - **`requisitos/`**: documento de requisitos (casos de uso, requisitos não funcionais, rastreabilidade com o protótipo e dicionário de dados).
- **`netlify/functions/`**: a função do Netlify que publica a API (`/api/*`).
- **`Padrões Adotados/`**: padrões da equipe, como as regras de verificação e análise de requisitos e as [boas práticas de codificação](Padrões%20Adotados/Boas%20Práticas%20de%20Codificação.md).
  - **`registros/`**: um arquivo por verificação dos requisitos, nomeado `verificacao-AAAA-MM-DD.md` com a data em que foi feita. Cada registro traz o resultado de cada requisito nas regras e o nome do revisor, que deve ser um integrante diferente do autor dos requisitos.
- **`public/`**: arquivos estáticos utilizados pela aplicação, como ícones e imagens.
- **`src/`**: contém o código-fonte principal do sistema.
  - **`backend/`**: componentes responsáveis pelas regras de negócio, autenticação por sessão, controle de permissões e processamento das requisições.
  - **`config/`**: configurações de variáveis de ambiente, seleção de persistência (`memoria` ou `firestore`) e inicialização do Firebase Admin.
  - **`frontend/`**: 20 páginas em `pages/`, 20 scripts em `js/`, utilitários compartilhados em `js/utils/` e folha de estilos em `css/style.css`.
- **`teste/`**: evidências e relatórios da Sprint 3 (casos de teste de validação, análise de cobertura e capturas `ct01` a `ct17`).
- **`tests/`**: arquivos relacionados aos testes automatizados.
  - **`e2e/`**: testes automatizados da API REST de ponta a ponta.
  - **`unit/`**: testes unitários dos serviços de negócio.
  - **`validacao/`**: testes automatizados no navegador com Playwright cobrindo todos os fluxos de usuário.

---

## 6. REGRAS DE USO DO GIT

Estas regras valem para todos os integrantes e organizam o trabalho em conjunto no repositório.

### 6.1. Estratégia de branches

A `main` guarda sempre a versão estável, que é publicada no Netlify. Ninguém faz commit direto na `main`: todo trabalho é feito em uma branch própria e entra por Pull Request.

| Branch | Uso | Exemplo |
|---|---|---|
| `main` | Versão estável e publicada. Só recebe Pull Requests aprovados. | `main` |
| `feat/<descricao>` | Nova funcionalidade. | `feat/crud-jogador` |
| `fix/<descricao>` | Correção de erro. | `fix/placar-acima-de-12` |
| `docs/<descricao>` | Documentação e diagramas. | `docs/diagrama-de-classes` |
| `refactor/<descricao>` | Melhoria de código sem mudar o comportamento. | `refactor/services-partida` |
| `test/<descricao>` | Criação ou ajuste de testes. | `test/registrar-pontos` |

**Regras dos nomes:** tudo minúsculo, sem acento, palavras separadas por hífen (`-`), com até 5 palavras. Isso vale também para branches criadas por ferramentas automáticas.

**Fluxo de trabalho:**

1. Atualize a `main` local: `git checkout main && git pull`.
2. Crie a branch da tarefa: `git checkout -b feat/crud-jogador`.
3. Faça commits pequenos seguindo o padrão da seção 6.2.
4. Envie a branch: `git push -u origin feat/crud-jogador`.
5. Abra um Pull Request para a `main`, com o item da sprint na descrição escrito como "item 24" (sem `#`, que o GitHub transforma em link para issue), e mova a tarefa para **Em revisão** no Kanban.
6. O outro integrante revisa usando o checklist das [Boas Práticas de Codificação](Padrões%20Adotados/Boas%20Práticas%20de%20Codificação.md#3-checklist-de-revisão-do-pull-request) e aprova.
7. Depois do merge, apague a branch e mova a tarefa para **Feito** no Kanban.

### 6.2. Padrão de mensagens de commit

As mensagens seguem o padrão [Padrões de Commits](https://github.com/iuricode/padroes-de-commits), baseado no *Conventional Commits*:

```text
<tipo>(<escopo opcional>): <descrição>

<corpo opcional: o que mudou e por quê>
```

| Tipo | Quando usar |
|---|---|
| `feat` | Nova funcionalidade. |
| `fix` | Correção de erro. |
| `docs` | Mudança só na documentação (README, requisitos, diagramas, comentários). |
| `style` | Formatação do código (espaços, ponto e vírgula), sem mudar a lógica. |
| `refactor` | Mudança no código que não altera o comportamento. |
| `test` | Criação ou alteração de testes. |
| `build` | Build, deploy e dependências (`package.json`, `netlify.toml`). |
| `perf` | Melhoria de desempenho. |
| `ci` | Integração contínua (GitHub Actions). |
| `chore` | Tarefas que não entram no código do sistema (ex.: `.gitignore`). |
| `cleanup` | Remoção de código comentado ou trechos desnecessários. |
| `remove` | Remoção de arquivos, pastas ou funcionalidades obsoletas. |

**Regras da mensagem:**

1. Tipo e escopo em minúsculo; o escopo é a parte do sistema afetada (`jogador`, `partida`, `readme`, `diagramas`).
2. Descrição em português, começando com verbo no presente e em minúsculo (`adiciona`, `corrige`, `remove`), sem ponto final.
3. Descrição com até 72 caracteres.
4. Um commit trata de um único assunto. Se a descrição precisar de "e", provavelmente são dois commits.

**Exemplos:**

```text
feat(jogador): adiciona cadastro de jogador
fix(partida): impede placar acima de 12 pontos
docs(readme): adiciona regras de uso do git
build: configura deploy no Netlify
chore: atualiza extensões ignoradas no .gitignore
```

### 6.3. Onde fica cada coisa

| Conteúdo | Pasta |
|---|---|
| Código do frontend (HTML, CSS, JavaScript das telas) | `src/frontend/` |
| Código do backend (rotas, controllers, services, repositories, models) | `src/backend/` |
| Configuração da aplicação (Firebase, variáveis) | `src/config/` |
| Imagens e ícones | `public/assets/` |
| Testes automatizados | `tests/` |
| Documento de requisitos | `docs/requisitos/` |
| Diagramas (classes, pacotes, sequência, implantação) | `docs/diagramas/` |
| Padrões da equipe (requisitos, codificação) | `Padrões Adotados/` |

Documentação não fica dentro de `src/`, e código não fica dentro de `docs/`. Diagramas são versionados no formato editável (código Mermaid em `docs/diagramas/README.md`) e também em imagem (`.png`), para serem vistos no GitHub.

### 6.4. Arquivos ignorados (`.gitignore`)

O arquivo [`.gitignore`](.gitignore) impede que entrem no repositório arquivos gerados, instalados ou pessoais. Os principais grupos são:

| Grupo | Exemplos | Motivo |
|---|---|---|
| Dependências | `node_modules/` | São recriadas com `npm install`. |
| Build e deploy | `dist/`, `.netlify/` | São gerados pelo Netlify a partir de `src/`. |
| Firebase | `.firebase/`, `firebase-debug.log` | Cache e logs locais do Firebase CLI. |
| Credenciais | `.env`, `firebase-service-account.json`, `*.pem` | **Nunca** podem ficar públicas. Use o `.env.example` como modelo. |
| Logs e testes | `*.log`, `coverage/` | Resultados gerados ao rodar o projeto. |
| Editores e sistema | `.vscode/*`, `.idea/`, `.DS_Store`, `Thumbs.db` | Configurações pessoais de cada máquina. |
| Temporários | `*.tmp`, `*.bak`, `*~`, `~$*` | Arquivos de backup e de bloqueio do Word. |

Antes de cada commit, confira com `git status` se nenhum arquivo dessas categorias está sendo enviado.

---

## 7. BOAS PRÁTICAS DE CODIFICAÇÃO

A equipe segue 8 regras de codificação, descritas com exemplos no documento [Boas Práticas de Codificação](Padrões%20Adotados/Boas%20Práticas%20de%20Codificação.md):

| ID | Regra |
|---|---|
| BP01 | Padrão de notação: camelCase para variáveis e funções, PascalCase para classes, UPPER_SNAKE_CASE para constantes, kebab-case para arquivos. |
| BP02 | Documentação com JSDoc em toda função exportada, citando o requisito (`@see RFxxx`); comentários explicam o porquê. |
| BP03 | Funções pequenas (até 30 linhas e 3 parâmetros) com uma única responsabilidade. |
| BP04 | Separação em camadas (routes, controllers, services, repositories, models), seguindo SOLID. |
| BP05 | Sem números e textos mágicos: valores do negócio em constantes nomeadas. |
| BP06 | Tratamento de erros explícito, com `async`/`await`, `try`/`catch` e mensagens em português. |
| BP07 | Não repetir código (DRY). |
| BP08 | Formatação padronizada: 2 espaços, ponto e vírgula, aspas simples, `const`/`let` e `===`. |

---

## 8. EQUIPE DE DESENVOLVIMENTO

Projeto desenvolvido por:

- **Bruno dos Santos Custódio**
- **Gabriel Carvalho Batista**

O desenvolvimento será realizado de forma colaborativa, com participação dos integrantes nas diferentes etapas do processo de Engenharia de Software.

O histórico de desenvolvimento e as contribuições individuais poderão ser acompanhados por meio dos commits registrados no GitHub.

---

**TrucoHub — Organize suas partidas, acompanhe seus resultados e domine a mesa!** 🃏
