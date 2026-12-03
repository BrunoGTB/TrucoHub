/**
 * Controller de amizades (RF006 a RF008).
 */

const STATUS_SUCESSO = Object.freeze({
  OK: 200,
  CRIADO: 201,
  SEM_CONTEUDO: 204
});

export class AmizadeController {
  /** @type {import('../services/amizade-service.js').AmizadeService} */
  #service;

  /** @param {import('../services/amizade-service.js').AmizadeService} service */
  constructor(service) {
    this.#service = service;
  }

  /**
   * GET /api/amizades
   * @see RF008
   */
  listar = async (req, res) => {
    const dados = await this.#service.listarAmigosEPedidos(req.jogadorAutenticado.id);
    res.status(STATUS_SUCESSO.OK).json(dados);
  };

  /**
   * POST /api/amizades
   * @see RF006
   */
  enviarPedido = async (req, res) => {
    const amizade = await this.#service.enviarPedido(
      req.jogadorAutenticado.id,
      req.body?.idDestinatario
    );
    res.status(STATUS_SUCESSO.CRIADO).json(amizade);
  };

  /**
   * POST /api/amizades/:id/responder
   * @see RF007
   */
  responder = async (req, res) => {
    const resultado = await this.#service.responderPedido(
      req.jogadorAutenticado.id,
      req.params.id,
      Boolean(req.body?.aceitar)
    );
    res.status(STATUS_SUCESSO.OK).json(resultado);
  };

  /**
   * DELETE /api/amizades/:id
   * @see RF006
   * @see RF008
   */
  excluir = async (req, res) => {
    await this.#service.desfazerAmizade(req.jogadorAutenticado.id, req.params.id);
    res.status(STATUS_SUCESSO.SEM_CONTEUDO).end();
  };
}
