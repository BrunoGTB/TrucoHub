/**
 * Controller de administração: moderação de jogadores e partidas (RF024, RF025, RF005.4, RF015.2).
 */

const STATUS_SUCESSO = Object.freeze({
  OK: 200,
  SEM_CONTEUDO: 204
});

export class AdminController {
  /** @type {import('../services/admin-service.js').AdminService} */
  #service;

  /** @param {import('../services/admin-service.js').AdminService} service */
  constructor(service) {
    this.#service = service;
  }

  /**
   * GET /api/admin/jogadores?busca=texto
   * @see RF024
   */
  listarJogadores = async (req, res) => {
    const busca = typeof req.query.busca === 'string' ? req.query.busca : '';
    const jogadores = await this.#service.listarJogadores(busca);
    res.status(STATUS_SUCESSO.OK).json(jogadores);
  };

  /**
   * POST /api/admin/jogadores/:id/banir
   * @see RF024
   */
  banirJogador = async (req, res) => {
    const jogador = await this.#service.banirJogador(req.jogadorAutenticado.id, req.params.id);
    res.status(STATUS_SUCESSO.OK).json(jogador);
  };

  /**
   * POST /api/admin/jogadores/:id/reativar
   * @see RF025
   */
  reativarJogador = async (req, res) => {
    const jogador = await this.#service.reativarJogador(req.params.id);
    res.status(STATUS_SUCESSO.OK).json(jogador);
  };

  /**
   * DELETE /api/admin/jogadores/:id
   * @see RF005
   */
  excluirJogador = async (req, res) => {
    await this.#service.excluirJogador(req.jogadorAutenticado.id, req.params.id);
    res.status(STATUS_SUCESSO.SEM_CONTEUDO).end();
  };

  /**
   * GET /api/admin/partidas?busca=texto
   * @see RF015
   */
  listarPartidas = async (req, res) => {
    const busca = typeof req.query.busca === 'string' ? req.query.busca : '';
    const partidas = await this.#service.listarPartidas(busca);
    res.status(STATUS_SUCESSO.OK).json(partidas);
  };

  /**
   * DELETE /api/admin/partidas/:id
   * @see RF015
   */
  excluirPartida = async (req, res) => {
    await this.#service.excluirPartida(req.params.id);
    res.status(STATUS_SUCESSO.SEM_CONTEUDO).end();
  };
}
