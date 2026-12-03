/**
 * Controller de notificações do jogador autenticado.
 */

const STATUS_SUCESSO = Object.freeze({
  OK: 200,
  SEM_CONTEUDO: 204
});

export class NotificacaoController {
  /** @type {object} */
  #notificacaoRepository;

  /** @param {object} notificacaoRepository */
  constructor(notificacaoRepository) {
    this.#notificacaoRepository = notificacaoRepository;
  }

  /** GET /api/notificacoes */
  listar = async (req, res) => {
    const notificacoes = await this.#notificacaoRepository.listarPorJogador(
      req.jogadorAutenticado.id
    );
    res.status(STATUS_SUCESSO.OK).json(notificacoes);
  };

  /** POST /api/notificacoes/ler */
  marcarLidas = async (req, res) => {
    await this.#notificacaoRepository.marcarTodasComoLidas(req.jogadorAutenticado.id);
    res.status(STATUS_SUCESSO.SEM_CONTEUDO).end();
  };
}
