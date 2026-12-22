# Sistema de Gestão — Felipão Suplementos

## Quem usa
Felipão, dono da Felipão Suplementos (Oliveira/MG), MEI, vende online (Instagram, WhatsApp, site felipaosuplementos.com.br). Faz tudo sozinho: venda, embalagem, envio e atendimento. Não é programador — explique em português simples.

## Objetivo
Tirar o controle da cabeça e da planilha. Sistema simples, rápido de usar no celular, que cresce aos poucos.

## Módulos (nesta ordem, um de cada vez)
1. Produtos e estoque — nome, marca, categoria, sabor/variação, custo, preço, quantidade, foto. Importar do catálogo.
2. Clientes e fiado — quem deve, quanto, desde quando, pagamentos parciais. Importar da planilha de devedores.
3. Vendas — Pix, cartão, dinheiro, link de pagamento ou fiado; baixa estoque automaticamente; parcelamento.
4. Painel — vendido no dia/mês, lucro estimado, total a receber, produtos acabando.
5. Depois: cobrança por WhatsApp, entregas, relatórios.

## Regras
- Português em tudo. Usar "Felipão", nunca "Felipe".
- Mobile primeiro: botões grandes, poucos cliques para vender.
- Visual limpo em branco e azul.
- Nunca apagar dados sem confirmação nem quebrar o que já funciona.
- Registrar data/hora de toda venda, pagamento e ajuste de estoque.
- Botão de exportar/backup em planilha.
- Começar simples e melhorar com o uso.

## Antes de toda publicação (obrigatório)
- Rodar `node testes/verificar.mjs` (só dados inventados). Ele faz venda, fiado, pagamento, extrato, comprovante, busca, backup, confere que nada se perde ao recarregar e que não há erro de JavaScript, no celular e no computador. Só publicar se terminar com "Tudo certo".
- Olhar as fotos em `testes/telas/` (celular e computador) e mostrar antes/depois quando mudar o visual.
- Subir a versão do cache em `sw.js` a cada mudança.

## Como trabalhar comigo
- Antes de cada módulo, mostre o plano em poucas linhas e espere meu ok.
- Ao terminar, diga como testar em 3 passos.
- Commits pequenos, mensagens em português.
