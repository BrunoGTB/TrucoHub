# Análise de Cobertura dos Testes – TrucoHub

Os testes automatizados do backend utilizam o executor nativo do Node.js (`node --test`) com medição de cobertura integrada (`--experimental-test-coverage`).

## Como executar

```bash
npm test            # executa os 64 testes unitários e de API
npm run test:cobertura
```

---

## Resultado consolidado (`npm run test:cobertura`)

- **Total de suítes:** 20
- **Total de testes:** 64 (**64 aprovados**, 0 falhas, 0 ignorados)
- **Cobertura global (linhas):** **92,60%**
- **Cobertura global (branches):** **83,19%**
- **Cobertura global (funções):** **89,60%**

---

## Cobertura por arquivo (`src/`)

| Camada / Arquivo | Linhas (%) | Branches (%) | Funções (%) |
|---|---:|---:|---:|
| `src/backend/app.js` | 100,00 | 80,00 | 75,00 |
| `src/config/ambiente.js` | 100,00 | 100,00 | 100,00 |
| `src/backend/errors/app-error.js` | 100,00 | 100,00 | 100,00 |
| `src/backend/middlewares/autenticar.js` | 100,00 | 100,00 | 100,00 |
| `src/backend/middlewares/tratar-erros.js` | 90,48 | 80,00 | 50,00 |
| `src/backend/utils/senha.js` | 100,00 | 100,00 | 100,00 |
| `src/backend/utils/sessao.js` | 91,23 | 70,00 | 100,00 |
| `src/backend/models/amizade.js` | 100,00 | 100,00 | 100,00 |
| `src/backend/models/convite-partida.js` | 100,00 | 100,00 | 100,00 |
| `src/backend/models/dupla.js` | 100,00 | 100,00 | 100,00 |
| `src/backend/models/jogador.js` | 100,00 | 100,00 | 100,00 |
| `src/backend/models/lancamento.js` | 100,00 | 100,00 | 100,00 |
| `src/backend/models/notificacao.js` | 100,00 | 100,00 | 100,00 |
| `src/backend/models/partida.js` | 100,00 | 94,44 | 100,00 |
| `src/backend/services/autenticacao-service.js` | 98,02 | 93,18 | 100,00 |
| `src/backend/services/jogador-service.js` | 95,43 | 85,19 | 100,00 |
| `src/backend/services/jogo-service.js` | 92,78 | 76,00 | 100,00 |
| `src/backend/services/admin-service.js` | 92,64 | 74,19 | 70,37 |
| `src/backend/services/amizade-service.js` | 85,94 | 75,76 | 81,82 |
| `src/backend/services/dupla-service.js` | 83,70 | 64,10 | 86,67 |
| `src/backend/services/partida-service.js` | 82,03 | 69,57 | 90,24 |
| `src/backend/services/competitivo-service.js` | 73,19 | 61,02 | 66,67 |
| `src/backend/routes/*.js` (8 arquivos) | 100,00 | 100,00 | 100,00 |
| `src/backend/controllers/autenticacao-controller.js` | 100,00 | 100,00 | 100,00 |
| `src/backend/controllers/jogador-controller.js` | 100,00 | 92,31 | 100,00 |
| `src/backend/controllers/competitivo-controller.js` | 95,45 | 71,43 | 80,00 |
| `src/backend/controllers/dupla-controller.js` | 94,03 | 100,00 | 71,43 |
| `src/backend/controllers/amizade-controller.js` | 93,65 | 100,00 | 66,67 |
| `src/backend/controllers/partida-controller.js` | 89,67 | 91,67 | 62,50 |
| `src/backend/controllers/admin-controller.js` | 86,49 | 100,00 | 50,00 |
| `src/backend/controllers/notificacao-controller.js` | 81,25 | 100,00 | 50,00 |
| `src/backend/repositories/*-memoria.js` | 81,82–100,00 | 80,00–100,00 | 71,43–100,00 |

---

## Observações sobre a cobertura

1. **Regras de negócio (`services/`)**: todas as regras críticas — hash scrypt (NF008), renovação/expiração de sessão (NF010), bloqueio após 5 senhas erradas (NF011), expiração de convites em 3 minutos (NF007), CRUD de 1 e 3 tabelas, limite de 12 pontos e moderação administrativa — possuem testes unitários dedicados com injeção de relógio e de repositórios em memória.
2. **Camada Firestore (`*-repository-firestore.js`)**: não entra na execução sem credenciais externas porque é substituída pelos repositórios em memória equivalentes (inversão de dependência, BP04).
3. **Trechos não cobertos**: correspondem majoritariamente a fluxos de exceção raros (ex.: erro inesperado HTTP 500 em `tratar-erros.js` e filtros opcionais em `competitivo-service.js` para partidas 2×2 específicas por dupla).
