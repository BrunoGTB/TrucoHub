/**
 * Controller competitivo: desempenho de jogador, dupla e ranking (RF020 a RF022).
 */

const STATUS_OK = 200;

export class CompetitivoController {
  /** @type {import('../services/competitivo-service.js').CompetitivoService} */
  #service;

  /** @param {import('../services/competitivo-service.js').CompetitivoService} service */
  constructor(service) {
    this.#service = service;
  }

  /**
   * GET /api/competitivo/desempenho/jogador/:id
   * @see RF020
   */
  desempenhoJogador = async (req, res) => {
    const dados = await this.#service.consultarDesempenhoJogador(req.params.id);
    res.status(STATUS_OK).json(dados);
  };

  /**
   * GET /api/competitivo/desempenho/dupla/:id
   * @see RF021
   */
  desempenhoDupla = async (req, res) => {
    const dados = await this.#service.consultarDesempenhoDupla(req.params.id);
    res.status(STATUS_OK).json(dados);
  };

  /**
   * GET /api/competitivo/ranking?tipo=geral&periodo=sempre
   * @see RF022
   */
  ranking = async (req, res) => {
    const tipo = typeof req.query.tipo === 'string' ? req.query.tipo : 'geral';
    const periodo = typeof req.query.periodo === 'string' ? req.query.periodo : 'sempre';
    const dados = await this.#service.consultarRanking({ tipo, periodo });
    res.status(STATUS_OK).json(dados);
  };
}
