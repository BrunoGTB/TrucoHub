/**
 * Cria os repositories do banco escolhido em BANCO_DADOS.
 *
 * Usado pelo servidor local (server.js) e pela função do Netlify (netlify/functions/api.mjs),
 * para que os dois escolham o banco da mesma forma.
 */
import { ambiente, TIPO_BANCO } from './ambiente.js';
import { PERFIL, criarJogador } from '../backend/models/jogador.js';
import { gerarHashSenha } from '../backend/utils/senha.js';
import { JogadorRepositoryMemoria } from '../backend/repositories/jogador-repository-memoria.js';
import { AmizadeRepositoryMemoria } from '../backend/repositories/amizade-repository-memoria.js';
import { DuplaRepositoryMemoria } from '../backend/repositories/dupla-repository-memoria.js';
import { PartidaRepositoryMemoria } from '../backend/repositories/partida-repository-memoria.js';
import {
  ConvitePartidaRepositoryMemoria
} from '../backend/repositories/convite-partida-repository-memoria.js';
import {
  LancamentoRepositoryMemoria
} from '../backend/repositories/lancamento-repository-memoria.js';
import {
  NotificacaoRepositoryMemoria
} from '../backend/repositories/notificacao-repository-memoria.js';

/**
 * Cria o repository de jogadores do banco configurado.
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
    return criarRepositoriosFirestore();
  }
  const jogadorRepository = new JogadorRepositoryMemoria();
  await semearAdminMemoria(jogadorRepository);
  return {
    jogadorRepository,
    amizadeRepository: new AmizadeRepositoryMemoria(),
    duplaRepository: new DuplaRepositoryMemoria(),
    partidaRepository: new PartidaRepositoryMemoria(),
    convitePartidaRepository: new ConvitePartidaRepositoryMemoria(),
    lancamentoRepository: new LancamentoRepositoryMemoria(),
    notificacaoRepository: new NotificacaoRepositoryMemoria()
  };
}

/**
 * Cria a conta inicial de Admin no modo memória quando ADMIN_EMAIL e ADMIN_SENHA
 * estão definidos no ambiente (RF024, RF025).
 * @param {JogadorRepositoryMemoria} jogadorRepository
 */
async function semearAdminMemoria(jogadorRepository) {
  if (!ambiente.adminEmail || !ambiente.adminSenha) {
    return;
  }
  if (await jogadorRepository.buscarPorEmail(ambiente.adminEmail)) {
    return;
  }
  const admin = criarJogador({
    nome: 'Administrador',
    apelido: '@admin',
    email: ambiente.adminEmail,
    senhaHash: await gerarHashSenha(ambiente.adminSenha)
  });
  await jogadorRepository.inserir({ ...admin, perfil: PERFIL.ADMIN });
}

/** Instancia todos os repositories do Cloud Firestore. */
async function criarRepositoriosFirestore() {
  const { obterFirestore } = await import('./firebase.js');
  const firestore = obterFirestore();
  const [
    { JogadorRepositoryFirestore },
    { AmizadeRepositoryFirestore },
    { DuplaRepositoryFirestore },
    { PartidaRepositoryFirestore },
    { ConvitePartidaRepositoryFirestore },
    { LancamentoRepositoryFirestore },
    { NotificacaoRepositoryFirestore }
  ] = await Promise.all([
    import('../backend/repositories/jogador-repository-firestore.js'),
    import('../backend/repositories/amizade-repository-firestore.js'),
    import('../backend/repositories/dupla-repository-firestore.js'),
    import('../backend/repositories/partida-repository-firestore.js'),
    import('../backend/repositories/convite-partida-repository-firestore.js'),
    import('../backend/repositories/lancamento-repository-firestore.js'),
    import('../backend/repositories/notificacao-repository-firestore.js')
  ]);
  return {
    jogadorRepository: new JogadorRepositoryFirestore(firestore),
    amizadeRepository: new AmizadeRepositoryFirestore(firestore),
    duplaRepository: new DuplaRepositoryFirestore(firestore),
    partidaRepository: new PartidaRepositoryFirestore(firestore),
    convitePartidaRepository: new ConvitePartidaRepositoryFirestore(firestore),
    lancamentoRepository: new LancamentoRepositoryFirestore(firestore),
    notificacaoRepository: new NotificacaoRepositoryFirestore(firestore)
  };
}
