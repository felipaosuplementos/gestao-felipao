// Comprovante da venda, para mandar ao cliente conferir (WhatsApp).
// Curto e prático. Sem custo, lucro nem observações internas; sem a palavra "fiado".

const reais = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const diaCurto = (iso) => { const [, m, d] = iso.split('-'); return `${d}/${m}`; };
const primeiroNome = (nome) => (nome || '').trim().split(/\s+/)[0] || '';

const NOMES = { pix: 'Pix', dinheiro: 'Dinheiro', debito: 'Débito', credito: 'Crédito', link: 'Link de pagamento', fiado: 'A prazo' };

function textoPagamento(v) {
  const t = NOMES[v.forma] || v.forma;
  const parcelas = v.forma === 'credito' ? v.parcelasCartao : v.forma === 'fiado' ? v.parcelasFiado : 0;
  return parcelas > 1 ? `${t} ${parcelas}x` : t;
}

// nomeCliente: nome de quem comprou (só para o "Olá"); pode ficar vazio.
export function textoComprovante(v, nomeCliente = '') {
  const nome = primeiroNome(nomeCliente);
  const linhas = ['*Felipão Suplementos*', `Olá${nome ? `, ${nome}` : ''}! Sua compra nº ${v.numero} (${diaCurto(v.dia)}):`, ''];
  for (const i of v.itens) {
    const produto = `${i.quantidade > 1 ? `${i.quantidade}x ` : ''}${i.nome}${i.variacao ? ` ${i.variacao}` : ''}`;
    linhas.push(`${produto} · ${reais(i.precoUnit * i.quantidade)}`);
  }
  if (v.desconto) linhas.push(`Desconto · −${reais(v.desconto)}`);
  if (v.frete && v.fretePagoPor !== 'eu') linhas.push(`Frete · ${reais(v.frete)}`);
  linhas.push('', `*Total: ${reais(v.total)}* · ${textoPagamento(v)}`, 'Obrigado pela preferência! 🙏');
  return linhas.join('\n');
}
