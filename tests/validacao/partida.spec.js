/**
 * Testes de validação (caixa-preta) do CRUD de Partida e Lista de Espera
 * (RF012 a RF016, RF023).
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

test.describe('CRUD de Partida e Lista de Espera (RF012 a RF016, RF023)', () => {
  test.beforeAll(() => {
    fs.mkdirSync(PASTA_CAPTURAS, { recursive: true });
  });

  test('cria, altera, publica em espera, entra, responde convite e exclui partida', async ({
    browser
  }) => {
    const contextoA = await browser.newContext();
    const contextoB = await browser.newContext();
    const pageA = await contextoA.newPage();
    const pageB = await contextoB.newPage();

    await cadastrarEEntrar(pageA, 'Lucas Criador', 'lucas_p', 'lucas.p@exemplo.com');
    const jogadorB = await cadastrarEEntrar(
      pageB,
      'Rafael Adversario',
      'rafael_p',
      'rafael.p@exemplo.com'
    );

    // Amizade entre Lucas e Rafael para partida com convite
    await pageA.goto(`/perfil.html?id=${encodeURIComponent(jogadorB.id)}`);
    await pageA.click('#botao-amizade');
    await expect(pageA.locator('#botao-amizade')).toHaveText('Pedido enviado');
    await pageB.goto('/amigos.html');
    await pageB.click('#lista-pedidos button:has-text("Aceitar")');
    await expect(pageB.locator('#lista-amigos')).toContainText('Lucas Criador');

    // Criar partida 1x1 convidando Rafael
    await pageA.goto('/nova-partida.html');
    await pageA.selectOption('select[name="tipo"]', '1x1');
    await pageA.fill('input[name="dataHoraAgendada"]', '2026-12-20T20:00');
    await pageA.selectOption('select[name="modoAdversario"]', 'convidar');
    await pageA.selectOption('select[name="idJogadorB"]', jogadorB.id);
    await pageA.click('#botao-enviar');
    await expect(pageA).toHaveURL(/\/partidas\.html$/, { timeout: 5000 });
    await expect(pageA.locator('#lista-partidas')).toContainText(
      'Lucas Criador × Rafael Adversario'
    );
    await capturarTela(pageA, 'ct09-partidas-agendadas.png');

    // Rafael aceita o convite na tela Convites
    await pageB.goto('/convites.html');
    await expect(pageB.locator('#lista-convites-partida')).toContainText('Lucas Criador');
    await pageB.click('#lista-convites-partida button:has-text("Aceitar")');
    await expect(pageB.locator('#mensagem')).toContainText('Convite aceito!');

    // Lucas edita a partida (RF014)
    await pageA.click('a:has-text("Editar")');
    await expect(pageA).toHaveURL(/\/nova-partida\.html\?editar=/);
    await pageA.fill('input[name="dataHoraAgendada"]', '2026-12-21T21:00');
    await pageA.click('#botao-enviar');
    await expect(pageA).toHaveURL(/\/partidas\.html$/, { timeout: 5000 });

    // Lucas cria partida 1x1 na lista de espera e exclui a primeira partida
    await pageA.click('button:has-text("Excluir")');
    await pageA.click('#dialogo-excluir button[value="confirmar"]');
    await expect(pageA.locator('#mensagem')).toHaveText('Partida excluída.');

    await pageA.goto('/nova-partida.html');
    await pageA.selectOption('select[name="tipo"]', '1x1');
    await pageA.fill('input[name="dataHoraAgendada"]', '2026-12-22T19:00');
    await pageA.selectOption('select[name="modoAdversario"]', 'espera');
    await pageA.click('#botao-enviar');
    await expect(pageA).toHaveURL(/\/partidas\.html$/, { timeout: 5000 });
    await capturarTela(pageA, 'ct10-nova-partida.png');

    // Rafael entra na partida em espera (RF023)
    await pageB.goto('/espera.html');
    await expect(pageB.locator('#lista-espera')).toContainText('Lucas Criador × Em espera');
    await capturarTela(pageB, 'ct11-lista-espera.png');
    await pageB.click('#lista-espera button:has-text("Entrar")');
    await expect(pageB).toHaveURL(/\/partidas\.html$/, { timeout: 5000 });
    await expect(pageB.locator('#lista-partidas')).toContainText(
      'Lucas Criador × Rafael Adversario'
    );

    await contextoA.close();
    await contextoB.close();
  });
});
