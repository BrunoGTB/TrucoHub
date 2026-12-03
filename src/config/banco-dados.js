/**
 * Cria os repositories do banco escolhido em BANCO_DADOS.
 *
 * Usado pelo servidor local (server.js) e pela função do Netlify (netlify/functions/api.mjs),
 * para que os dois escolham o banco da mesma forma.
 */
import { ambiente, TIPO_BANCO } from './ambiente.js';
import { JogadorRepositoryMemoria } from '../backend/repositories/jogador-repository-memoria.js';
import { AmizadeRepositoryMemoria } from '../backend/repositories/amizade-repository-memoria.js';
import { DuplaRepositoryMemoria } from '../backend/repositories/dupla-repository-memoria.js';
import {
  NotificacaoRepositoryMemoria
} from '../backend/repositories/notificacao-repository-memoria.js';

/**
 * Cria o repository de jogadores do banco configurado.
 * O Firestore é importado sob demanda, para o modo memória não exigir credenciais.
 * @returns {Promise<object>}
 */
export async function criarJogadorRepository() {
  if (ambiente.bancoDados === TIPO_BANCO.FIRESTORE) {
    const { obterFirestore } = await import('./firebase.js');
    const { JogadorRepositoryFirestore } = await import(
      '../backend/repositories/jogador-repository-firestore.js'
    );
    return new JogadorRepositoryFirestore(obterFirestore());
  }
  return new JogadorRepositoryMemoria();
}

/**
 * Cria todos os repositories da aplicação para o banco configurado.
 * @returns {Promise<object>}
 */
export async function criarRepositorios() {
  if (ambiente.bancoDados === TIPO_BANCO.FIRESTORE) {
    const { obterFirestore } = await import('./firebase.js');
    const firestore = obterFirestore();
    const { JogadorRepositoryFirestore } = await import(
      '../backend/repositories/jogador-repository-firestore.js'
    );
    const { AmizadeRepositoryFirestore } = await import(
      '../backend/repositories/amizade-repository-firestore.js'
    );
    const { DuplaRepositoryFirestore } = await import(
      '../backend/repositories/dupla-repository-firestore.js'
    );
    const { NotificacaoRepositoryFirestore } = await import(
      '../backend/repositories/notificacao-repository-firestore.js'
    );
    return {
      jogadorRepository: new JogadorRepositoryFirestore(firestore),
      amizadeRepository: new AmizadeRepositoryFirestore(firestore),
      duplaRepository: new DuplaRepositoryFirestore(firestore),
      notificacaoRepository: new NotificacaoRepositoryFirestore(firestore)
    };
  }
  return {
    jogadorRepository: new JogadorRepositoryMemoria(),
    amizadeRepository: new AmizadeRepositoryMemoria(),
    duplaRepository: new DuplaRepositoryMemoria(),
    notificacaoRepository: new NotificacaoRepositoryMemoria()
  };
}
