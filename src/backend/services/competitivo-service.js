/**
 * Regras de negócio competitivas: desempenho do jogador, desempenho da dupla
 * e rankings com filtros por tipo e período (RF020 a RF022, RF024.3).
 */
import { STATUS, estaExcluido, paraRespostaPublica } from '../models/jogador.js';
import { STATUS_DUPLA } from '../models/dupla.js';
import { LADO, STATUS_PARTIDA, TIPO_PARTIDA } from '../models/partida.js';
import { ErroNaoEncontrado } from '../errors/app-error.js';

const DIAS_SEMANA = 7;
const DIAS_MES = 30;
const MS_POR_DIA = 24 * 60 * 60 * 1000;
const PORCENTAGEM_MAXIMA = 100;

/**
 * Calcula o percentual de aproveitamento inteiro (0 a 100).
 * @param {number} vitorias
 * @param {number} partidas
 * @returns {number}
 */
function calcularAproveitamento(vitorias, partidas) {
  return partidas === 0 ? 0 : Math.round((vitorias / partidas) * PORCENTAGEM_MAXIMA);
}

/**
 * Ordena entradas do ranking: vitórias desc, aproveitamento desc, saldo desc (RF022.3, RF022.4).
 * @param {object[]} lista
 * @returns {object[]}
 */
function ordenarRanking(lista) {
  return [...lista]
    .sort((a, b) =>
      b.vitorias - a.vitorias ||
      b.aproveitamento - a.aproveitamento ||
      b.saldoPontos - a.saldoPontos ||
      a.nome.localeCompare(b.nome, 'pt-BR')
    )
    .map((item, indice) => ({ posicao: indice + 1, ...item }));
}

export class CompetitivoService {
  /** @type {object} */
  #partidaRepository;
  /** @type {object} */
  #duplaRepository;
  /** @type {object} */
  #jogadorRepository;
  /** @type {() => Date} */
  #agora;

  /** @param {object} dependencias */
  constructor(dependencias) {
    this.#partidaRepository = dependencias.partidaRepository;
    this.#duplaRepository = dependencias.duplaRepository;
    this.#jogadorRepository = dependencias.jogadorRepository;
    this.#agora = dependencias.agora ?? (() => new Date());
  }

  /**
   * Consulta o desempenho completo de um jogador (RF020).
   * Soma partidas 2x2 e 1x1 finalizadas, ignorando canceladas (RF020.1, RF020.2).
   * @param {string} idJogador
   * @returns {Promise<object>}
   * @see RF020
   */
  async consultarDesempenhoJogador(idJogador) {
    const jogador = await this.#jogadorRepository.buscarPorId(idJogador);
    if (!jogador || estaExcluido(jogador)) {
      throw new ErroNaoEncontrado('Jogador não encontrado.');
    }
    const [duplas, partidas, rankingGeral] = await Promise.all([
      this.#duplaRepository.listarTodas(),
      this.#obterFinalizadas(),
      this.consultarRanking({ tipo: 'geral', periodo: 'sempre' })
    ]);
    const mapaDuplas = new Map(duplas.map((dupla) => [dupla.id, dupla]));
    const resumo = this.#calcularResumoJogador(idJogador, partidas, mapaDuplas);
    const entradaRanking = rankingGeral.itens.find((item) => item.id === idJogador);
    return {
      jogador: paraRespostaPublica(jogador),
      ...resumo,
      posicaoRanking: entradaRanking?.posicao ?? null
    };
  }

  /**
   * Consulta o desempenho de uma dupla em partidas 2x2 finalizadas (RF021).
   * @param {string} idDupla
   * @returns {Promise<object>}
   * @see RF021
   */
  async consultarDesempenhoDupla(idDupla) {
    const dupla = await this.#duplaRepository.buscarPorId(idDupla);
    if (!dupla) {
      throw new ErroNaoEncontrado('Dupla não encontrada.');
    }
    const [partidas, rankingDuplas] = await Promise.all([
      this.#obterFinalizadas(),
      this.consultarRanking({ tipo: 'duplas', periodo: 'sempre' })
    ]);
    const daDupla = partidas.filter(
      (p) => p.tipo === TIPO_PARTIDA.DUPLAS && (p.idDuplaA === idDupla || p.idDuplaB === idDupla)
    );
    const stats = this.#acumularEstatisticasDupla(idDupla, daDupla);
    const entradaRanking = rankingDuplas.itens.find((item) => item.id === idDupla);
    return {
      ...stats,
      posicaoRanking: entradaRanking?.posicao ?? null,
      historico: daDupla.map((p) => ({
        id: p.id,
        pontosA: p.pontosA,
        pontosB: p.pontosB,
        venceu: this.#ladoVencedorDaDupla(p, idDupla),
        dataHoraFim: p.dataHoraFim
      }))
    };
  }

  /**
   * Monta o ranking por tipo (geral, duplas ou 1x1) e período (semana, mes, sempre) (RF022).
   * Jogadores banidos ou excluídos não aparecem (RF024.3).
   * @param {{ tipo?: string, periodo?: string }} [filtros]
   * @returns {Promise<{ tipo: string, periodo: string, itens: object[] }>}
   * @see RF022
   * @see RF024
   */
  async consultarRanking({ tipo = 'geral', periodo = 'sempre' } = {}) {
    const [jogadoresAtivos, duplas, finalizadas] = await Promise.all([
      this.#jogadorRepository.listarAtivos(),
      this.#duplaRepository.listarTodas(),
      this.#obterFinalizadas(periodo)
    ]);
    if (tipo === 'duplas') {
      const ativosSet = new Set(jogadoresAtivos.map((item) => item.id));
      const duplasValidas = duplas.filter(
        (d) =>
          d.status === STATUS_DUPLA.ATIVA &&
          ativosSet.has(d.idJogador1) &&
          ativosSet.has(d.idJogador2)
      );
      const partidas2x2 = finalizadas.filter((p) => p.tipo === TIPO_PARTIDA.DUPLAS);
      return { tipo, periodo, itens: this.#ranquearDuplas(duplasValidas, partidas2x2) };
    }
    const partidasFiltro = tipo === '1x1'
      ? finalizadas.filter((p) => p.tipo === TIPO_PARTIDA.INDIVIDUAL)
      : finalizadas;
    const mapaDuplas = new Map(duplas.map((dupla) => [dupla.id, dupla]));
    const itens = this.#ranquearJogadores(jogadoresAtivos, partidasFiltro, mapaDuplas);
    return { tipo, periodo, itens };
  }

  /** @param {string} [periodo] */
  async #obterFinalizadas(periodo = 'sempre') {
    const todas = await this.#partidaRepository.listarTodas();
    const finalizadas = todas.filter((p) => p.status === STATUS_PARTIDA.FINALIZADA);
    if (periodo === 'sempre') {
      return finalizadas;
    }
    const dias = periodo === 'semana' ? DIAS_SEMANA : DIAS_MES;
    const corte = this.#agora().getTime() - dias * MS_POR_DIA;
    return finalizadas.filter(
      (p) => new Date(p.dataHoraFim ?? p.dataHoraAgendada).getTime() >= corte
    );
  }

  /** @param {string} idJogador @param {object[]} partidas @param {Map} mapaDuplas */
  #calcularResumoJogador(idJogador, partidas, mapaDuplas) {
    let total = 0;
    let vitorias = 0;
    let saldoPontos = 0;
    const porDupla = new Map();
    const individual = { partidas: 0, vitorias: 0, derrotas: 0 };
    const mensal = new Map();

    for (const partida of partidas) {
      const participacao = this.#participacaoJogador(partida, idJogador, mapaDuplas);
      if (!participacao) {
        continue;
      }
      total += 1;
      if (participacao.venceu) {
        vitorias += 1;
      }
      saldoPontos += participacao.saldo;
      this.#registrarDetalheJogador(partida, participacao, { porDupla, individual, mensal });
    }
    const derrotas = total - vitorias;
    return {
      partidas: total,
      vitorias,
      derrotas,
      aproveitamento: calcularAproveitamento(vitorias, total),
      saldoPontos,
      porDupla: [...porDupla.values()].map((d) => ({
        ...d,
        aproveitamento: calcularAproveitamento(d.vitorias, d.partidas)
      })),
      individual: {
        ...individual,
        aproveitamento: calcularAproveitamento(individual.vitorias, individual.partidas)
      },
      evolucaoMensal: [...mensal.values()]
    };
  }

  /** @param {object} partida @param {object} part @param {object} acumuladores */
  #registrarDetalheJogador(partida, part, { porDupla, individual, mensal }) {
    if (part.dupla) {
      const atual = porDupla.get(part.dupla.id) ?? {
        id: part.dupla.id,
        nome: part.dupla.nome,
        partidas: 0,
        vitorias: 0
      };
      atual.partidas += 1;
      atual.vitorias += part.venceu ? 1 : 0;
      porDupla.set(part.dupla.id, atual);
    } else {
      individual.partidas += 1;
      individual.vitorias += part.venceu ? 1 : 0;
      individual.derrotas += part.venceu ? 0 : 1;
    }
    const mes = new Date(partida.dataHoraFim ?? partida.dataHoraAgendada).toISOString().slice(0, 7);
    const entradaMes = mensal.get(mes) ?? { mes, partidas: 0, vitorias: 0 };
    entradaMes.partidas += 1;
    entradaMes.vitorias += part.venceu ? 1 : 0;
    mensal.set(mes, entradaMes);
  }

  /** @param {object} partida @param {string} idJogador @param {Map} mapaDuplas */
  #participacaoJogador(partida, idJogador, mapaDuplas) {
    if (partida.tipo === TIPO_PARTIDA.INDIVIDUAL) {
      const lado = partida.idJogadorA === idJogador
        ? LADO.A
        : partida.idJogadorB === idJogador
          ? LADO.B
          : null;
      if (!lado) {
        return null;
      }
      const saldo = lado === LADO.A
        ? partida.pontosA - partida.pontosB
        : partida.pontosB - partida.pontosA;
      return { venceu: partida.ladoVencedor === lado, saldo, dupla: null };
    }
    const duplaA = mapaDuplas.get(partida.idDuplaA);
    const duplaB = mapaDuplas.get(partida.idDuplaB);
    const emA = duplaA && (duplaA.idJogador1 === idJogador || duplaA.idJogador2 === idJogador);
    const emB = duplaB && (duplaB.idJogador1 === idJogador || duplaB.idJogador2 === idJogador);
    if (!emA && !emB) {
      return null;
    }
    const lado = emA ? LADO.A : LADO.B;
    const saldo = lado === LADO.A
      ? partida.pontosA - partida.pontosB
      : partida.pontosB - partida.pontosA;
    return { venceu: partida.ladoVencedor === lado, saldo, dupla: emA ? duplaA : duplaB };
  }

  /** @param {object[]} jogadores @param {object[]} partidas @param {Map} mapaDuplas */
  #ranquearJogadores(jogadores, partidas, mapaDuplas) {
    const linhas = jogadores
      .filter((j) => j.status === STATUS.ATIVO && !estaExcluido(j))
      .map((jogador) => {
        const resumo = this.#calcularResumoJogador(jogador.id, partidas, mapaDuplas);
        return {
          id: jogador.id,
          nome: jogador.nome,
          apelido: jogador.apelido,
          fotoUrl: jogador.fotoUrl,
          partidas: resumo.partidas,
          vitorias: resumo.vitorias,
          derrotas: resumo.derrotas,
          aproveitamento: resumo.aproveitamento,
          saldoPontos: resumo.saldoPontos
        };
      });
    return ordenarRanking(linhas);
  }

  /** @param {object[]} duplas @param {object[]} partidas */
  #ranquearDuplas(duplas, partidas) {
    const linhas = duplas.map((dupla) => {
      const daDupla = partidas.filter((p) => p.idDuplaA === dupla.id || p.idDuplaB === dupla.id);
      const stats = this.#acumularEstatisticasDupla(dupla.id, daDupla);
      return { id: dupla.id, nome: dupla.nome, ...stats };
    });
    return ordenarRanking(linhas);
  }

  /** @param {string} idDupla @param {object[]} partidas */
  #acumularEstatisticasDupla(idDupla, partidas) {
    let vitorias = 0;
    let saldoPontos = 0;
    for (const p of partidas) {
      const emA = p.idDuplaA === idDupla;
      if (this.#ladoVencedorDaDupla(p, idDupla)) {
        vitorias += 1;
      }
      saldoPontos += emA ? p.pontosA - p.pontosB : p.pontosB - p.pontosA;
    }
    const total = partidas.length;
    return {
      partidas: total,
      vitorias,
      derrotas: total - vitorias,
      aproveitamento: calcularAproveitamento(vitorias, total),
      saldoPontos
    };
  }

  /** @param {object} partida @param {string} idDupla */
  #ladoVencedorDaDupla(partida, idDupla) {
    const lado = partida.idDuplaA === idDupla ? LADO.A : LADO.B;
    return partida.ladoVencedor === lado;
  }
}
