/**
 * Testes de validação (caixa-preta) de Jogo, Desempenho e Ranking (RF017 a RF022, NF002).
 * Executar com: npm run test:validacao
 */
import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';

const PASTA_CAPTURAS = path.resolve('teste/capturas');
const SENHA_PADRAO = 'senhaForte123';

async function capturarTela(page, nomeArquivo) {
  await page.screenshot({ path: path.join(PASTA_CAPTURAS, nomeArquivo), fullPage: true });
}

async function cadastrarEEntrar(page, nome, apelido, email) {
  const resposta = await page.request.post('/api/jogadores', {
    data: { nome, apelido, email, senha: SENHA_PADRAO, confirmacaoSenha: SENHA_PADRAO }
  });
  const jogador = await resposta.json();
  await page.goto('/login.html');
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="senha"]', SENHA_PADRAO);
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL(/\/index\.html$/);
  return jogador;
}

test.describe('Jogo, Desempenho e Ranking (RF017 a RF022)', () => {
  test.beforeAll(() => {
    fs.mkdirSync(PASTA_CAPTURAS, { recursive: true });
  });

  test('inicia partida, registra pontos, finaliza, exibe resultado, desempenho e ranking', async ({
    browser
  }) => {
    const contextoA = await browser.newContext();
    const contextoB = await browser.newContext();
    const pageA = await contextoA.newPage();
    const pageB = await contextoB.newPage();

    await cadastrarEEntrar(pageA, 'Marcos Truco', 'marcos_jg', 'marcos.jg@exemplo.com');
    const jogadorB = await cadastrarEEntrar(
      pageB,
      'Tiago Mesa',
      'tiago_jg',
      'tiago.jg@exemplo.com'
    );

    // Amizade + Partida 1x1 + Aceite
    await pageA.goto(`/perfil.html?id=${encodeURIComponent(jogadorB.id)}`);
    await pageA.click('#botao-amizade');
    await pageB.goto('/amigos.html');
    await pageB.click('#lista-pedidos button:has-text("Aceitar")');

    await pageA.goto('/nova-partida.html');
    await pageA.selectOption('select[name="tipo"]', '1x1');
    await pageA.fill('input[name="dataHoraAgendada"]', '2026-12-25T18:00');
    await pageA.selectOption('select[name="idJogadorB"]', jogadorB.id);
    await pageA.click('#botao-enviar');
    await expect(pageA).toHaveURL(/\/partidas\.html$/, { timeout: 5000 });

    await pageB.goto('/convites.html');
    await pageB.click('#lista-convites-partida button:has-text("Aceitar")');
    await expect(pageB.locator('#mensagem')).toContainText('Convite aceito!');

    // Iniciar partida e registrar pontos
    await pageA.reload();
    await pageA.click('button:has-text("Iniciar")');
    await expect(pageA).toHaveURL(/\/partida-andamento\.html\?id=/);

    const botaoTruco = pageA.locator('#botoes-a button[data-valor="3"]');
    const caixa = await botaoTruco.boundingBox();
    expect(caixa.width).toBeGreaterThanOrEqual(44);
    expect(caixa.height).toBeGreaterThanOrEqual(44);

    await botaoTruco.click();
    await expect(pageA.locator('#pontos-a')).toHaveText('3');
    await capturarTela(pageA, 'ct12-partida-andamento.png');

    await pageA.click('#botoes-a button[data-valor="9"]');
    await expect(pageA.locator('#pontos-a')).toHaveText('12');
    await pageA.click('#dialogo-finalizar button[value="encerrar"]');
    await expect(pageA).toHaveURL(/\/resultado\.html\?id=/);
    await expect(pageA.locator('#texto-vencedor')).toContainText('Marcos Truco');
    await capturarTela(pageA, 'ct13-resultado.png');

    // Desempenho e Ranking
    await pageA.goto('/desempenho.html');
    await expect(pageA.locator('#des-vitorias')).toHaveText('1');
    await capturarTela(pageA, 'ct14-desempenho.png');

    await pageA.goto('/ranking.html');
    await expect(pageA.locator('#lista-ranking')).toContainText('Marcos Truco');
    await capturarTela(pageA, 'ct15-ranking.png');

    await contextoA.close();
    await contextoB.close();
  });
});
