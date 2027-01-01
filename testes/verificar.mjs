// Verificação automática do sistema — rodar ANTES de toda publicação.
//   node testes/verificar.mjs            (fotos das telas vão para testes/telas/, fora do git)
// Usa só dados inventados (nada de clientes ou produtos reais).
// Confere: telas abrem (celular e computador), venda, fiado parcelado, pagamento,
// extrato, comprovante, busca, cancelamento, tarefas, painel, backup, e se
// NENHUM dado se perde ao recarregar o sistema. Termina com código 1 se algo falhar.
import { createRequire } from 'module';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const telas = path.join(raiz, 'testes', 'telas');
fs.mkdirSync(telas, { recursive: true });
const req = createRequire(import.meta.url);
let playwright;
try { playwright = req('playwright'); } catch { playwright = createRequire('/opt/node22/lib/node_modules/')('playwright'); }

// Servidor local simples (sem instalar nada)
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.csv': 'text/csv' };
const servidor = http.createServer((q, r) => {
  let f = path.join(raiz, decodeURIComponent(q.url.split('?')[0]));
  if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': tipos[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(d); } });
}).listen(0);
const URL_APP = `http://localhost:${servidor.address().port}/`;

// Produtos inventados
const csv = path.join(telas, 'produtos-teste.csv');
fs.writeFileSync(csv, ['codigo;nome;marca;categoria;tamanho;custo;preco',
  't-1;Whey Teste;Marca A;Proteína;900 g;100,00;150,00',
  't-2;Creatina Teste;Marca B;Creatina;300 g;60,00;90,00',
  't-3;Pré-Treino Teste;Marca A;Pré-treino;300 g;70,00;',
  't-4;Vitamina Teste;Marca C;Vitaminas;60 cápsulas;;45,00'].join('\n'));

let falhas = 0;
const ok = (nome, cond, extra = '') => { if (!cond) falhas++; console.log(cond ? '✅' : '❌', nome, cond ? '' : extra); };
const erros = [];

const b = await playwright.chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true, bypassCSP: true });
const pg = await ctx.newPage();
pg.on('pageerror', (e) => erros.push('JS: ' + e.message));
pg.on('console', (m) => { if (m.type() === 'error' && !/firebase|googleapis|gstatic|net::|Failed to load resource/i.test(m.text())) erros.push('console: ' + m.text()); });
pg.on('dialog', (d) => d.accept());
await ctx.route(/wa\.me|whatsapp/, (r) => r.fulfill({ body: 'ok' }));

const entrar = async () => { await pg.waitForTimeout(1200); if (await pg.locator('#btn-sem-nuvem').isVisible()) await pg.click('#btn-sem-nuvem'); };
const aba = async (t) => { await pg.click(`.aba[data-tela="${t}"]`); await pg.waitForTimeout(400); };
const fechar = (sel) => pg.locator(sel).evaluate((d) => d.open && d.close());
const contar = () => pg.evaluate(async () => {
  const db = await import('./js/db.js');
  const [p, v, l, c] = await Promise.all([db.listarProdutos(), db.listarVendas('0000-01-01', '9999-12-31'), db.listarLancamentos(), db.listarClientes()]);
  return { produtos: p.length, vendas: v.length, lancamentos: l.length, clientes: c.length };
});

await pg.goto(URL_APP); await entrar();
await pg.setInputFiles('#input-planilha', csv); await pg.waitForSelector('#dlg-importar[open]');
await pg.click('#importar-confirmar'); await pg.waitForTimeout(700);
ok('Importar planilha de produtos', (await contar()).produtos === 4);

// Entrada de pedido: soma ao estoque e avisa se a mesma planilha for lançada de novo
const csvEntrada = path.join(telas, 'entrada-teste.csv');
fs.writeFileSync(csvEntrada, 'codigo;nome;custo;entrada\nt-1;Whey Teste;100,00;3\n');
for (let vez = 1; vez <= 2; vez++) {
  await pg.setInputFiles('#input-planilha', csvEntrada); await pg.waitForSelector('#dlg-importar[open]');
  const previa = await pg.locator('#importar-conteudo').innerText();
  if (vez === 2) ok('Aviso de planilha já lançada', /já foi lançada/.test(previa));
  await pg.click('#importar-confirmar'); await pg.waitForTimeout(500);
}
const qtdWhey = await pg.evaluate(async () => (await (await import('./js/db.js')).listarProdutos()).find((p) => p.codigo === 't-1').quantidade);
ok('Entrada soma ao estoque (3 + 3 = 6)', qtdWhey === 6, qtdWhey);

// Recomeçar a contagem: tudo vira "a conferir"; o mesmo pedido pode entrar de novo sem aviso
await pg.click('.btn-abrir-menu >> nth=0'); await pg.waitForTimeout(300);
await pg.click('.menu-cuidado summary'); await pg.click('#menu-recomecar-estoque'); await pg.click('#confirmar-sim'); await pg.waitForTimeout(800);
const qtdZerada = await pg.evaluate(async () => (await (await import('./js/db.js')).listarProdutos()).find((p) => p.codigo === 't-1').quantidade);
ok('Recomeçar contagem deixa "a conferir"', qtdZerada == null, qtdZerada);
await pg.setInputFiles('#input-planilha', csvEntrada); await pg.waitForSelector('#dlg-importar[open]');
ok('Depois de recomeçar, sem aviso de repetida', !/já foi lançada/.test(await pg.locator('#importar-conteudo').innerText()));
await pg.click('#importar-confirmar'); await pg.waitForTimeout(500);
ok('Pedido conta a partir do zero (3)', (await pg.evaluate(async () => (await (await import('./js/db.js')).listarProdutos()).find((p) => p.codigo === 't-1').quantidade)) === 3);

for (const t of ['inicio', 'estoque', 'vendas', 'clientes', 'tarefas']) { await aba(t); ok(`Tela ${t} abre`, await pg.locator(`#tela-${t}`).isVisible()); }

await aba('estoque'); await pg.fill('#busca', 'creatina'); await pg.waitForTimeout(300);
ok('Busca de produto', (await pg.locator('#lista .item').count()) === 1);
await pg.fill('#busca', '');

// Venda Pix: custo vem do cadastro
await aba('vendas'); await pg.click('#btn-nova-venda'); await pg.waitForTimeout(400);
await pg.fill('#form-venda [name=nome]', 'Cliente Pix');
await pg.fill('#venda-busca', 'whey teste'); await pg.click('#venda-resultados [data-produto] >> nth=0');
ok('Custo do cadastro na venda', (await pg.inputValue('#venda-carrinho [data-custo]')) === '100,00');
if (!(await pg.inputValue('#venda-carrinho [data-preco]'))) await pg.fill('#venda-carrinho [data-preco]', '150');
await pg.waitForTimeout(200);
ok('Lucro da venda', /50,00/.test(await pg.locator('#venda-lucro').innerText()), await pg.locator('#venda-lucro').innerText());
// Frete: por padrão o Felipão paga (não soma no total, sai do lucro)
await pg.fill('#form-venda [name=frete]', '20'); await pg.waitForTimeout(200);
ok('Frete: "Eu pago" já vem marcado', (await pg.locator('#venda-frete-quem [data-frete="eu"]').getAttribute('aria-pressed')) === 'true');
ok('Frete pago por mim: lucro 30,00', /30,00/.test(await pg.locator('#venda-lucro').innerText()), await pg.locator('#venda-lucro').innerText());
await pg.click('#venda-finalizar'); await pg.waitForTimeout(800);
ok('Venda Pix registrada', (await pg.locator('#lista-vendas .item').count()) === 1);

// Venda a prazo em 2 parcelas
await pg.click('#btn-nova-venda'); await pg.waitForTimeout(400);
await pg.fill('#form-venda [name=nome]', 'Cliente Prazo');
await pg.fill('#venda-busca', 'creatina teste'); await pg.click('#venda-resultados [data-produto] >> nth=0');
await pg.fill('#venda-carrinho [data-preco]', '200');
await pg.click('#venda-formas [data-forma="fiado"]'); await pg.waitForTimeout(200);
if (!(await pg.inputValue('#form-venda [name=cliente]'))) await pg.fill('#form-venda [name=cliente]', 'Cliente Prazo');
await pg.selectOption('#form-venda [name=parcelasFiado]', '2'); await pg.waitForTimeout(200);
await pg.click('#venda-finalizar'); await pg.waitForTimeout(900);
if (await pg.locator('#dlg-confirmar[open]').isVisible()) { await pg.click('#confirmar-sim'); await pg.waitForTimeout(500); }
ok('A prazo em 2 parcelas', (await pg.evaluate(async () => (await (await import('./js/db.js')).listarLancamentos()).filter((l) => l.tipo === 'fiado').length)) === 2);

// Comprovante
await pg.click('#lista-vendas .item >> text=Cliente Pix'); await pg.waitForTimeout(300);
await pg.click('#btn-comprovante'); await pg.waitForTimeout(300);
const comp = await pg.inputValue('#comprovante-texto');
ok('Comprovante com total', /Total: R\$\s?150,00/.test(comp), comp);
ok('Comprovante sem custo/lucro', !/custo|lucro|fiado/i.test(comp));
await fechar('#dlg-comprovante');

// Busca de vendas e olho
await fechar('#dlg-venda-detalhe');
await pg.fill('#busca-vendas', 'prazo'); await pg.waitForTimeout(300);
ok('Busca de vendas', /1 venda encontrada/.test(await pg.locator('#vendas-busca-resumo').innerText()));
await pg.fill('#busca-vendas', '');
ok('Olho esconde os totais', (await pg.locator('#vendas-total').evaluate((e) => getComputedStyle(e).filter)) !== 'none');

// Cancelar a venda Pix
await pg.click('#lista-vendas .item >> text=Cliente Pix'); await pg.waitForTimeout(300);
await pg.click('#btn-cancelar-venda'); await pg.click('#confirmar-sim'); await pg.waitForTimeout(600);
ok('Venda cancelada', /cancelada/i.test(await pg.locator('#lista-vendas').innerText()));
await fechar('#dlg-venda-detalhe');

// Pagamento parcial e extrato
await aba('clientes'); await pg.click('#lista-clientes .item >> text=Cliente Prazo'); await pg.waitForTimeout(300);
await pg.click('[data-lanc="pagamento"]'); await pg.fill('#form-lanc [name=valor]', '50');
await pg.click('#form-lanc button[type=submit]'); await pg.waitForTimeout(700);
await pg.click('[data-acao="extrato"]'); await pg.waitForTimeout(300);
const ext = await pg.inputValue('#extrato-texto');
ok('Extrato com saldo R$ 150,00', /Saldo: R\$\s?150,00/.test(ext), ext);
ok('Extrato sem palavras constrangedoras', !/fiado|d[ií]vida|deve|atras|vencid|cobran/i.test(ext));
await fechar('#dlg-extrato'); await fechar('#dlg-cliente');

await aba('tarefas'); await pg.fill('#nova-tarefa-texto', 'Tarefa teste'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(400);
ok('Tarefa criada', /Tarefa teste/.test(await pg.locator('#tela-tarefas').innerText()));

await aba('inicio');
ok('Painel: vendido hoje R$ 200,00', /R\$\s?200,00/.test(await pg.locator('#painel').innerText()));
ok('Painel: seta › desligada no mês atual', await pg.locator('[data-mes-nav="-1"]').isDisabled());
await pg.click('[data-top="geral"]'); await pg.waitForTimeout(200);
ok('Painel: mais vendidos geral', /desde o começo/.test(await pg.locator('[aria-label="Mais vendidos"]').innerText()));
await pg.click('[data-top="mes"]');
await pg.click('[data-ir="mais-vendidos"]'); await pg.waitForTimeout(300);
ok('Mais vendidos mostra marca e tamanho', /Marca B · 300 g/.test(await pg.locator('#vendidos-lista').innerText()), await pg.locator('#vendidos-lista').innerText());
await pg.click('#vendidos-lista [data-produto] >> nth=0'); await pg.waitForTimeout(400);
ok('Tocar no produto abre a ficha', /Creatina Teste/.test(await pg.locator('#dlg-produto').innerText()) && await pg.locator('#produto-conteudo').isVisible());
await fechar('#dlg-produto'); await fechar('#dlg-mais-vendidos');

// Nenhum dado se perde ao fechar e abrir de novo
const antes = await contar();
await pg.reload(); await entrar();
const depois = await contar();
ok('Nada se perdeu ao recarregar', JSON.stringify(antes) === JSON.stringify(depois), `${JSON.stringify(antes)} → ${JSON.stringify(depois)}`);
ok('Quantidades esperadas', antes.produtos === 4 && antes.vendas === 2 && antes.lancamentos === 3, JSON.stringify(antes));

await pg.click('.btn-abrir-menu >> nth=0'); await pg.waitForTimeout(300);
const [dl] = await Promise.all([pg.waitForEvent('download', { timeout: 8000 }).catch(() => null), pg.click('#menu-backup-completo')]);
ok('Backup completo baixa', !!dl);
if (await pg.locator('#dlg-menu[open], dialog.menu[open]').count()) await pg.keyboard.press('Escape');

// Fotos das telas: celular e computador
for (const [nome, vp] of [['celular', { width: 390, height: 844 }], ['computador', { width: 1440, height: 900 }]]) {
  await pg.setViewportSize(vp); await pg.waitForTimeout(300);
  for (const t of ['inicio', 'estoque', 'vendas', 'clientes', 'tarefas']) { await aba(t); await pg.screenshot({ path: path.join(telas, `${nome}-${t}.png`) }); }
  const largura = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  ok(`${nome}: nada passa da largura da tela`, largura <= 0, `${largura}px a mais`);
}
// Computador: ficha da venda ao lado da tabela
await aba('vendas'); await pg.click('#lista-vendas .item >> nth=0'); await pg.waitForTimeout(400);
ok('Computador: ficha ao lado com linha marcada', (await pg.locator('#lista-vendas .item[aria-current="true"]').count()) === 1);
await pg.screenshot({ path: path.join(telas, 'computador-vendas-ficha.png') });

// Modo escuro (quando o iPhone/computador está no modo escuro)
await fechar('#dlg-venda-detalhe');
await pg.emulateMedia({ colorScheme: 'dark' });
for (const [nome, vp] of [['celular', { width: 390, height: 844 }], ['computador', { width: 1440, height: 900 }]]) {
  await pg.setViewportSize(vp); await pg.waitForTimeout(300);
  for (const t of ['inicio', 'estoque', 'vendas', 'clientes', 'tarefas']) { await aba(t); await pg.screenshot({ path: path.join(telas, `escuro-${nome}-${t}.png`) }); }
}
ok('Modo escuro liga sozinho', (await pg.evaluate(() => getComputedStyle(document.body).backgroundColor)) !== 'rgb(244, 247, 252)');
await pg.emulateMedia({ colorScheme: 'light' });
ok('Modo claro continua igual', (await pg.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(244, 247, 252)');

ok('Sem erros de JavaScript', erros.length === 0, erros.join(' | '));
await b.close(); servidor.close();
console.log(falhas ? `\n❌ ${falhas} problema(s). NÃO publicar.` : '\n✅ Tudo certo. Pode publicar.');
process.exit(falhas ? 1 : 0);
