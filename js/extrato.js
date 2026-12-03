// Extrato da conta do cliente, para mandar no WhatsApp.
// Texto neutro e educado: só "conta", "compras", "pagamentos" e "saldo".

const reais = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dia = (iso) => { const [a, m, d] = iso.split('-'); return `${d}/${m}/${a.slice(2)}`; };
const primeiroNome = (nome) => (nome || '').trim().split(/\s+/)[0] || '';

// Mesma ordem do cálculo do saldo: o que veio da planilha é o mais antigo.
const chave = (l) => `${l.origem === 'planilha' || (l.dataAproximada && !l.vencimento) ? '0000-00-00' : l.data}|${l.registradoEm || ''}`;

// Só o período atual: tudo depois da última vez que a conta ficou zerada.
export function periodoAtual(lancamentos) {
  const validos = lancamentos.filter((l) => !l.cancelado).sort((a, b) => chave(a).localeCompare(chave(b)));
  let saldo = 0;
  let inicio = 0;
  let anterior = 0; // crédito que sobrou antes do período (fica negativo)
  validos.forEach((l, i) => {
    saldo += l.tipo === 'fiado' ? l.valor : -l.valor;
    if (saldo <= 0) { inicio = i + 1; anterior = saldo; }
  });
  return { itens: validos.slice(inicio), anterior };
}

// Junta as parcelas de uma mesma compra numa linha só.
function compras(itens) {
  const grupos = new Map();
  for (const l of itens.filter((x) => x.tipo === 'fiado')) {
    const daPlanilha = l.origem === 'planilha';
    const k = daPlanilha ? 'planilha' : l.grupo || l.vendaId || l.id;
    const g = grupos.get(k);
    if (g) g.valor += l.valor;
    else grupos.set(k, { data: daPlanilha ? null : l.data, valor: l.valor, descricao: daPlanilha ? 'Compras anteriores' : (l.descricao || 'Compra') });
  }
  return [...grupos.values()];
}

export function textoExtrato(cliente, lancamentos, hoje) {
  const { itens, anterior } = periodoAtual(lancamentos);
  const lista = compras(itens);
  const pagamentos = itens.filter((l) => l.tipo === 'pagamento');
  const totalCompras = lista.reduce((s, c) => s + c.valor, 0);
  const totalPago = pagamentos.reduce((s, p) => s + p.valor, 0) - anterior;
  const saldo = Math.max(0, totalCompras - totalPago);
  const nome = primeiroNome(cliente.nome);

  const linhas = ['*Felipão Suplementos* 💪', `Olá${nome ? `, ${nome}` : ''}! Segue o resumo da sua conta:`, ''];
  linhas.push('🛒 *Compras*');
  for (const c of lista) linhas.push(`• ${c.data ? `${dia(c.data)} — ` : ''}${c.descricao} — ${reais(c.valor)}`);
  if (pagamentos.length || anterior < 0) {
    linhas.push('', '✅ *Pagamentos recebidos*');
    if (anterior < 0) linhas.push(`• Crédito anterior — ${reais(-anterior)}`);
    for (const p of pagamentos) linhas.push(`• ${dia(p.data)} — ${p.forma || 'Pagamento'} — ${reais(p.valor)}`);
  }
  linhas.push('', `Total das compras: ${reais(totalCompras)}`);
  if (totalPago > 0) linhas.push(`Pagamentos: ${reais(totalPago)}`);
  linhas.push(`*Saldo atual: ${reais(saldo)}*`, '', `Atualizado em ${dia(hoje)}.`, 'Qualquer dúvida é só me chamar. Obrigado pela confiança! 🙏');
  return linhas.join('\n');
}
