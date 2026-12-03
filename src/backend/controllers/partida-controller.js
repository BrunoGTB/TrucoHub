/**
 * Controller de partidas (CRUD de 3 tabelas, convites e lista de espera).
 */

const STATUS_SUCESSO = Object.freeze({
  OK: 200,
  CRIADO: 201,
  SEM_CONTEUDO: 204
});

export class PartidaController {
  /** @type {import('../services/partida-service.js').PartidaService} */
  #service;
  /** @type {import('../services/jogo-service.js').JogoService|null} */
  #jogoService;

  /**
   * @param {import('../services/partida-service.js').PartidaService} service
   * @param {import('../services/jogo-service.js').JogoService|null} [jogoService]
   */
  constructor(service, jogoService = null) {
    this.#service = service;
    this.#jogoService = jogoService;
  }

  /**
   * GET /api/partidas
   * @see RF013
   */
  listar = async (req, res) => {
    const partidas = await this.#service.listarPartidasDoJogador(req.jogadorAutenticado.id);
    res.status(STATUS_SUCESSO.OK).json(partidas);
  };

  /**
   * GET /api/partidas/espera?tipo=2x2
   * @see RF023
   */
  listarEmEspera = async (req, res) => {
    const tipo = typeof req.query.tipo === 'string' ? req.query.tipo : '';
    const partidas = await this.#service.listarPartidasEmEspera(tipo);
    res.status(STATUS_SUCESSO.OK).json(partidas);
  };

  /**
   * GET /api/partidas/convites
   * @see RF016
   */
  listarConvites = async (req, res) => {
    const convites = await this.#service.listarConvitesPendentes(req.jogadorAutenticado.id);
    res.status(STATUS_SUCESSO.OK).json(convites);
  };

  /**
   * GET /api/partidas/:id
   * @see RF013
   */
  consultar = async (req, res) => {
    const partida = await this.#service.consultarPartida(req.params.id);
    res.status(STATUS_SUCESSO.OK).json(partida);
  };

  /**
   * POST /api/partidas
   * @see RF012
   */
  criar = async (req, res) => {
    const partida = await this.#service.criarPartida(req.jogadorAutenticado.id, req.body);
    res.status(STATUS_SUCESSO.CRIADO).location(`/api/partidas/${partida.id}`).json(partida);
  };

  /**
   * PATCH /api/partidas/:id
   * @see RF014
   */
  alterar = async (req, res) => {
    const partida = await this.#service.alterarPartida(
      req.jogadorAutenticado.id,
      req.params.id,
      req.body
    );
    res.status(STATUS_SUCESSO.OK).json(partida);
  };

  /**
   * DELETE /api/partidas/:id
   * @see RF015
   */
  excluir = async (req, res) => {
    const resultado = await this.#service.excluirPartida(
      req.jogadorAutenticado.id,
      req.params.id
    );
    if (resultado.cancelada) {
      res.status(STATUS_SUCESSO.OK).json({ cancelada: true });
      return;
    }
    res.status(STATUS_SUCESSO.SEM_CONTEUDO).end();
  };

  /**
   * POST /api/partidas/:id/entrar
   * @see RF023
   */
  entrarEmEspera = async (req, res) => {
    const partida = await this.#service.entrarEmPartidaEmEspera(
      req.jogadorAutenticado.id,
      req.params.id,
      req.body
    );
    res.status(STATUS_SUCESSO.OK).json(partida);
  };

  /**
   * POST /api/partidas/convites/:id/responder
   * @see RF016
   */
  responderConvite = async (req, res) => {
    const resultado = await this.#service.responderConvitePartida(
      req.jogadorAutenticado.id,
      req.params.id,
      Boolean(req.body?.aceitar)
    );
    res.status(STATUS_SUCESSO.OK).json(resultado);
  };

  /**
   * POST /api/partidas/:id/iniciar
   * @see RF017
   */
  iniciar = async (req, res) => {
    const placar = await this.#jogoService.iniciarPartida(
      req.jogadorAutenticado.id,
      req.params.id
    );
    res.status(STATUS_SUCESSO.OK).json(placar);
  };

  /**
   * GET /api/partidas/:id/placar
   * @see RF018
   */
  consultarPlacar = async (req, res) => {
    const placar = await this.#jogoService.consultarPlacar(req.params.id);
    res.status(STATUS_SUCESSO.OK).json(placar);
  };

  /**
   * POST /api/partidas/:id/pontos
   * @see RF018
   */
  registrarPontos = async (req, res) => {
    const placar = await this.#jogoService.registrarPontos(
      req.jogadorAutenticado.id,
      req.params.id,
      req.body
    );
    res.status(STATUS_SUCESSO.OK).json(placar);
  };

  /**
   * DELETE /api/partidas/:id/pontos/ultimo
   * @see RF018
   */
  desfazerPonto = async (req, res) => {
    const placar = await this.#jogoService.desfazerUltimoLancamento(
      req.jogadorAutenticado.id,
      req.params.id
    );
    res.status(STATUS_SUCESSO.OK).json(placar);
  };

  /**
   * POST /api/partidas/:id/finalizar
   * @see RF019
   */
  finalizar = async (req, res) => {
    const resultado = await this.#jogoService.finalizarPartida(
      req.jogadorAutenticado.id,
      req.params.id
    );
    res.status(STATUS_SUCESSO.OK).json(resultado);
  };
}
