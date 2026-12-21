// Comprovante da venda, para mandar ao cliente conferir (WhatsApp).
// Sem custo, lucro nem observações internas; texto neutro (sem a palavra "fiado").

const reais = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dia = (iso) => { const [a, m, d] = iso.split('-'); return `${d}/${m}/${a.slice(2)}`; };
const primeiroNome = (nome) => (nome || '').trim().split(/\s+/)[0] || '';

const NOMES = { pix: 'Pix', dinheiro: 'Dinheiro', debito: 'Cartão de débito', credito: 'Cartão de crédito', link: 'Link de pagamento', fiado: 'A prazo' };

function textoPagamento(v) {
  let t = NOMES[v.forma] || v.forma;
  if (v.forma === 'credito' && v.parcelasCartao > 1) t += ` em ${v.parcelasCartao}x`;
  if (v.forma === 'fiado' && v.parcelasFiado > 1) t += ` em ${v.parcelasFiado}x`;
  if (v.forma === 'dinheiro' && v.recebido != null) t += ` (recebido ${reais(v.recebido)}, troco ${reais(v.troco || 0)})`;
  return t;
}

// nomeCliente: nome de quem comprou (só para o "Olá"); pode ficar vazio.
export function textoComprovante(v, nomeCliente = '') {
  const nome = primeiroNome(nomeCliente);
  const linhas = [
    '*Felipão Suplementos* 💪',
    `Olá${nome ? `, ${nome}` : ''}! Segue o resumo da sua compra:`,
    '',
    `🧾 *Pedido nº ${v.numero}* · ${dia(v.dia)}`,
    '',
  ];
  for (const i of v.itens) {
    const produto = `${i.nome}${i.variacao ? ` ${i.variacao}` : ''}`;
    linhas.push(i.quantidade > 1
      ? `• ${i.quantidade}x ${produto} — ${reais(i.precoUnit)} cada = ${reais(i.precoUnit * i.quantidade)}`
      : `• 1x ${produto} — ${reais(i.precoUnit)}`);
  }
  const subtotal = v.itens.reduce((s, i) => s + i.precoUnit * i.quantidade, 0);
  const unidades = v.itens.reduce((s, i) => s + i.quantidade, 0);
  linhas.push('', `Produtos (${unidades} ${unidades === 1 ? 'item' : 'itens'}): ${reais(subtotal)}`);
  if (v.desconto) linhas.push(`Desconto: − ${reais(v.desconto)}`);
  if (v.frete && v.fretePagoPor !== 'eu') linhas.push(`Frete: + ${reais(v.frete)}`);
  linhas.push(`*Total: ${reais(v.total)}*`, '', `💳 Pagamento: ${textoPagamento(v)}`, '',
    'Obrigado pela compra! Qualquer dúvida é só me chamar. 🙏');
  return linhas.join('\n');
}
