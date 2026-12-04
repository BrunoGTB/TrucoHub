# CRUD de Partida – Operação Complexa com 3 Tabelas (RF012 a RF016, RF023)

CRUD da operação de negócio principal da Sprint 3, manipulando **três tabelas/coleções** em conjunto: **`partidas`**, **`duplas`** e **`jogadores`** (além da tabela intermediária **`convites_partida`** e de **`lancamentos`** durante o jogo).

## Camadas

```text
src/frontend/pages/*.html            telas: partidas, nova-partida, espera, partida-andamento, resultado
        │ HTTP / JSON (Bearer token)
src/backend/routes/partida-routes.js
src/backend/controllers/partida-controller.js
src/backend/services/partida-service.js   regras RF012 a RF016, RF023
src/backend/services/jogo-service.js      regras RF017 a RF019
src/backend/repositories/*-repository-*.js
src/backend/models/{partida,dupla,jogador,convite-partida,lancamento}.js
```

## Endpoints de Partida e Jogo

| Método | Caminho | Ação | Requisito |
|---|---|---|---|
| POST | `/api/partidas` | Criar partida (2×2 ou 1×1, convite ou espera) | RF012 |
| GET | `/api/partidas` | Listar partidas do jogador autenticado | RF013 |
| GET | `/api/partidas/espera?tipo=` | Listar partidas na lista de espera | RF023 |
| GET | `/api/partidas/convites` | Listar convites de partida pendentes | RF016 |
| GET | `/api/partidas/:id` | Consultar partida detalhada | RF013 |
| PATCH | `/api/partidas/:id` | Alterar data, horário ou adversário (criador) | RF014 |
| DELETE | `/api/partidas/:id` | Excluir partida agendada/em espera ou cancelar | RF015 |
| POST | `/api/partidas/:id/entrar` | Entrar em partida em espera | RF023 |
| POST | `/api/partidas/convites/:id/responder` | Aceitar ou recusar convite (expira em 3 min) | RF016 |
| POST | `/api/partidas/:id/iniciar` | Iniciar partida agendada (criador) | RF017 |
| GET | `/api/partidas/:id/placar` | Consultar placar e lançamentos | RF018 |
| POST | `/api/partidas/:id/pontos` | Somar 1, 3, 6, 9 ou 12 pontos (limite 12) | RF018 |
| DELETE | `/api/partidas/:id/pontos/ultimo` | Desfazer último lançamento | RF018 |
| POST | `/api/partidas/:id/finalizar` | Encerrar partida com vencedor (12 pontos) | RF019 |

## Regras principais

- **Unicidade de jogadores (RF012.3):** nenhum jogador pode participar nos dois lados.
- **Amizade obrigatória para convites (RF012.4):** apenas amigos podem ser convidados; na lista de espera (RF023.1) qualquer jogador ou dupla pode entrar sem amizade.
- **Expiração (NF007):** convites sem resposta após 180 segundos passam para `EXPIRADO` e notificam o criador.
- **Autorização (RF014.1, RF015.1, RF017.1, RF018.3):** apenas o criador altera, inicia, pontua, desfaz ou exclui a própria partida não finalizada. Somente contas `ADMIN` excluem partidas finalizadas (RF015.2).
