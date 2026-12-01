// Justificativa de todo pedido fora do OTIF (regras do arquivo TARGET, aba 2): primeiro os alertas registrados
// no portal, depois a ocorrência validada e, por fim, as regras de horário do Performaxxi (saída do CD, 1º cliente,
// permanência na loja anterior, inversão de sequência). Mostra os ofensores nos cards do Resumo do dia,
// a tabela por motivo e o Excel com as justificativas.
(() => {
const W = window;
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const chave = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const hh = (s) => (s ? String(s).slice(11, 16) : '—');
TC.njSaidaTol = 30;   // min de atraso na saída do CD que já explicam o atraso da rota
TC.njLojaMin = 60;    // permanência na loja anterior (min) que atrasa os próximos clientes

// Novos motivos de alerta (lista do arquivo). Os que "não consideram" fazem a entrega contar como na janela.
Object.assign(TC.alTipos, {
  transito: 'Trânsito – atraso no deslocamento', manifestacao: 'Manifestação – via bloqueada (não conta atraso)', clima: 'Condições climáticas (não conta atraso)',
  posto_fiscal: 'Parado em posto fiscal – Nexxa (Comfrio)', posto_fiscal_cli: 'Parado em posto fiscal – cliente',
  faturamento: 'Problema com faturamento – Nexxa', faturamento_cli: 'Problema com faturamento – cliente',
  conexao: 'Problema de conexão (T.I)', interface: 'Problema de interface (T.I)', armazem: 'Problema no armazém (logística)',
  atraso_carreg: 'Atraso operacional no carregamento', atraso_separacao: 'Atraso na separação', programacao: 'Atraso na programação',
  inversao_rota: 'Inversão de rota', loja_ant_outra: 'Demora na loja anterior – outra rede', loja_ant_mesma: 'Demora na loja anterior – mesma rede',
  recusa: 'Responsável recusou o pedido', ausente: 'Responsável não estava no local', pedido_errado_cli: 'Pedido inserido erroneamente – cliente',
  pedido_errado: 'Pedido inserido erroneamente – Nexxa', corte: 'Corte de produto', captacao: 'Falha na captação'
});
// motivo, responsável do atraso, área Nexxa responsável (aba 2 do TARGET)
const M = (m, r, a) => ({motivo: m, resp: r, area: a});
TC.njPorAlerta = {
  transito: M('TRÂNSITO', 'NEXXA', 'Transporte'), manifestacao: M('MANIFESTAÇÕES', 'NÃO CONSIDERAR', '—'), clima: M('CONDIÇÕES CLIMÁTICAS', 'NÃO CONSIDERAR', '—'),
  recusa: M('RESPONSÁVEL RECUSOU PEDIDO', 'CLIENTE', 'Comercial'), ausente: M('RESPONSÁVEL NÃO ESTAVA NO LOCAL PARA RECEBIMENTO', 'CLIENTE', 'Comercial'),
  loja_ant_outra: M('PROBLEMAS NO RECEBIMENTO DA LOJA ANTERIOR (OUTRA REDE)', 'NEXXA', 'Comercial'), loja_ant_mesma: M('PROBLEMAS NO RECEBIMENTO DA LOJA ANTERIOR (MESMA REDE)', 'CLIENTE', 'Comercial'),
  pedido_errado_cli: M('PEDIDO INSERIDO ERRONEAMENTE', 'CLIENTE', 'Comercial'), pedido_errado: M('PEDIDO INSERIDO ERRONEAMENTE', 'NEXXA', 'Comercial'),
  posto_fiscal: M('POSTO FISCAL (COMFRIO)', 'NEXXA', 'Financeiro'), posto_fiscal_cli: M('POSTO FISCAL (CLIENTE)', 'CLIENTE', 'Comercial'),
  corte: M('CORTE DE PRODUTO', 'NEXXA', 'Logistica'), captacao: M('CAPTAÇÃO', 'NEXXA', 'Comercial'),
  faturamento: M('PROBLEMA FATURAMENTO', 'NEXXA', 'Transporte'), faturamento_cli: M('PROBLEMA FATURAMENTO', 'CLIENTE', 'Comercial'),
  conexao: M('PROBLEMA DE CONEXÃO', 'NEXXA', 'T.I'), interface: M('PROBLEMA DE INTERFACE', 'NEXXA', 'T.I'), armazem: M('PROBLEMA ARMAZÉM', 'NEXXA', 'Logistica'),
  atraso_carreg: M('ATRASO CARREGAMENTO', 'NEXXA', 'Logistica'), atraso_saida: M('ATRASO CARREGAMENTO', 'NEXXA', 'Logistica'),
  programacao: M('PROGRAMAÇÃO', 'NEXXA', 'Transporte'), reprogramado: M('PROGRAMAÇÃO', 'NEXXA', 'Transporte'), excesso_volumes: M('PROGRAMAÇÃO', 'NEXXA', 'Transporte'),
  inversao_rota: M('INVERSÃO DE ROTA', 'NEXXA', 'Transporte'), socorro: M('QUEBRA VEÍCULO', 'NEXXA', 'Transporte'), quebrado_prox: M('QUEBRA VEÍCULO', 'NEXXA', 'Transporte'),
  atraso_separacao: M('ATRASO SEPARAÇÃO', 'NEXXA', 'Logistica'), sinistro: M('SINISTRO', 'NEXXA', 'Transporte')
};
const areaVal = {'Nexxa-Transporte': 'Transporte', 'Nexxa-Comercial': 'Comercial', 'Nexxa-Logistica': 'Logistica', 'Nexxa-ADM': 'ADM'};
const kid = (id) => String(id).replace(/[^A-Za-z0-9_\-.~:@+]/g, '~');
// paradas da rota (índice por data|rota)
let IX = null, IXsrc = null;
const paradas = (r) => {
  const g = dash.data('entregas_cliente'); if (g.status !== 'ok') return [];
  if (IXsrc !== g.data) { IX = new Map(); g.data.forEach((x) => { const k = x.data + '|' + x.rota; if (!IX.has(k)) IX.set(k, []); IX.get(k).push(x); }); IXsrc = g.data; }
  return IX.get(r.data + '|' + r.rota) || [];
};
const fimJanela = (r) => { const f = String(r.janela || '').split('–')[1]; return /^\d\d:\d\d$/.test(f || '') ? f : ''; };
// ---- regras de horário (Performaxxi) para um atraso sem alerta ----
const porHorario = (r) => {
  const P = paradas(r), sp = TC.tmin(r.saida_prevista), sr = TC.tmin(r.saida_cd);
  const tl = +r.tolerancia_min || 60, fim = fimJanela(r);
  const cheg = 'chegada ' + hh(r.chegada_real) + (fim ? ', janela até ' + fim + ' (T.L ' + TC.fmin(tl) + ')' : '');
  if (sp !== null && sr !== null && sr - sp > TC.njSaidaTol) return Object.assign(M('ATRASO CARREGAMENTO', 'NEXXA', 'Logistica'), {fonte: 'Performaxxi', evid: 'Saída do CD às ' + hh(r.saida_cd) + ', prevista ' + hh(r.saida_prevista) + ' (+' + TC.fmin(Math.round(sr - sp)) + ') · ' + cheg});
  const sq = +r.seq_realizada, spl = +r.seq_planejada;
  if (sq && spl && P.some((x) => +x.seq_planejada > spl && +x.seq_realizada && +x.seq_realizada < sq)) return Object.assign(M('INVERSÃO DE ROTA', 'NEXXA', 'Transporte'), {fonte: 'Performaxxi', evid: 'Planejado como ' + spl + 'º cliente, atendido como ' + sq + 'º · ' + cheg});
  if (sq > 1) {
    const ant = P.find((x) => +x.seq_realizada === sq - 1);
    if (ant) {
      const perm = ant.chegada_real && ant.fim_atend ? TC.tmin(ant.fim_atend) - TC.tmin(ant.chegada_real) : (+ant.min_atendimento || 0);
      const naJanela = ant.on_time === 'SIM' || ant.sla_janela === 'SIM';
      if (naJanela && perm >= TC.njLojaMin) {
        const mesma = chave(ant.grupo) && chave(ant.grupo) === chave(r.grupo);
        return Object.assign(mesma ? M('PROBLEMAS NO RECEBIMENTO DA LOJA ANTERIOR (MESMA REDE)', 'CLIENTE', 'Comercial') : M('PROBLEMAS NO RECEBIMENTO DA LOJA ANTERIOR (OUTRA REDE)', 'NEXXA', 'Comercial'),
          {fonte: 'Performaxxi', evid: 'Cliente anterior ' + (ant.codigo || '') + ' ' + (ant.cliente || '') + ' atendido na janela, ficou ' + TC.fmin(Math.round(perm)) + ' no local · ' + cheg});
      }
    }
  }
  if (sr === null) return Object.assign(M('TRÂNSITO', 'NEXXA', 'Transporte'), {fonte: 'Performaxxi', evid: 'Sem horário de saída do CD no Performaxxi · ' + cheg});
  return Object.assign(M('TRÂNSITO', 'NEXXA', 'Transporte'), {fonte: 'Performaxxi', evid: (sq === 1 ? 'Saiu do CD no horário (' + hh(r.saida_cd) + ') e chegou atrasado no 1º cliente' : 'Saiu do CD no horário (' + hh(r.saida_cd) + ') e acumulou atraso no deslocamento até o ' + (sq || '?') + 'º cliente') + ' · ' + cheg});
};
// ---- ocorrência (falta, avaria, devolução…) ----
const porOcorrencia = (r) => {
  const v = TC.ocVal ? TC.ocVal.get(kid(r.id)) : null, c = String(r.comentario || '').toLowerCase(), oc = r.ocorrencia;
  const ev = 'Ocorrência: ' + oc + (r.comentario ? ' · ' + r.comentario : '') + (v ? ' · validada' + (v.responsavel ? ' (' + v.responsavel + ')' : '') : ' · sem validação');
  if (/recus/.test(c)) return Object.assign(M('RESPONSÁVEL RECUSOU PEDIDO', 'CLIENTE', 'Comercial'), {fonte: 'Ocorrência', evid: ev});
  if (/ausen|fechad|n[aã]o estava|sem respons/.test(c)) return Object.assign(M('RESPONSÁVEL NÃO ESTAVA NO LOCAL PARA RECEBIMENTO', 'CLIENTE', 'Comercial'), {fonte: 'Ocorrência', evid: ev});
  if (/corte/.test(c)) return Object.assign(M('CORTE DE PRODUTO', 'NEXXA', 'Logistica'), {fonte: 'Ocorrência', evid: ev});
  if (/capta/.test(c)) return Object.assign(M('CAPTAÇÃO', 'NEXXA', 'Comercial'), {fonte: 'Ocorrência', evid: ev});
  if (/\bnf\b|nota fiscal|fatur/.test(c)) return Object.assign(M('PROBLEMA FATURAMENTO', 'NEXXA', 'Transporte'), {fonte: 'Ocorrência', evid: ev});
  if (/errad|erro de pedido|pedido errado/.test(c)) return Object.assign(M('PEDIDO INSERIDO ERRONEAMENTE', 'NEXXA', 'Comercial'), {fonte: 'Ocorrência', evid: ev});
  const area = v && v.responsavel ? (areaVal[v.responsavel] || v.responsavel) : (/^(Falta|Avaria)$/i.test(oc) ? 'Transporte' : 'A validar');
  return Object.assign(M('OCORRÊNCIA – ' + String(oc).toUpperCase(), 'NEXXA', area), {fonte: 'Ocorrência', evid: ev});
};
// justificativa do pedido: {motivo, resp, area, fonte, evid, indicador}
TC.njJust = (r) => {
  if (!r || r.otif !== 'NÃO') return null;
  const atraso = r.on_time === 'NÃO' || r.sla_janela === 'NÃO';
  const ind = atraso ? (r.sla_janela === 'NÃO' ? 'Fora do SLA janela' : 'Fora do On Time') + (r.ocorrencia ? ' + ocorrência' : '') : 'Ocorrência';
  const al = TC.alDaEntrega ? TC.alDaEntrega(r) : null, m = al && TC.njPorAlerta[al.tipo];
  let j = null;
  const deOcorrencia = al && ['recusa', 'ausente', 'pedido_errado', 'pedido_errado_cli', 'corte', 'captacao'].includes(al.tipo);
  if (m && (atraso || deOcorrencia)) j = Object.assign({}, m, {fonte: 'Alerta', evid: (TC.alTipos[al.tipo] || al.tipo) + (al.obs ? ' · ' + al.obs : '') + (al.em ? ' · registrado em ' + new Date(al.em).toLocaleString('pt-BR', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'}) : '')});
  else if (!atraso && r.ocorrencia) j = porOcorrencia(r);
  else if (atraso) { j = porHorario(r); if (al) j.evid = 'Alerta: ' + (TC.alTipos[al.tipo] || al.tipo) + (al.obs ? ' (' + al.obs + ')' : '') + ' · ' + j.evid; }
  else j = Object.assign(M('SEM INFORMAÇÃO', 'A DEFINIR', 'A validar'), {fonte: '—', evid: 'Sem alerta, ocorrência ou horário para justificar'});
  if (atraso && r.ocorrencia && j.fonte !== 'Ocorrência') j.evid += ' · também com ocorrência: ' + r.ocorrencia;
  j.indicador = ind;
  return j;
};
// motivos de um conjunto de pedidos (os do card ou do resumo)
TC.njAgrupa = (rows) => {
  const m = new Map(); let n = 0;
  rows.forEach((r) => { const j = TC.njJust(r); if (!j) return; n++; const k = j.motivo + '|' + j.resp; if (!m.has(k)) m.set(k, {motivo: j.motivo, resp: j.resp, area: j.area, n: 0}); m.get(k).n++; });
  return {n, L: Array.from(m.values()).sort((a, b) => b.n - a.n)};
};
const nome = (m) => m.charAt(0) + m.slice(1).toLowerCase();
// ofensores no card (SLA, On Time, OTIF)
dash.draw('rsOf', (e) => {
  const c = TC.rsCalc ? TC.rsCalc() : null, T = TC.rsPopTipos && TC.rsPopTipos[e.dataset.k];
  e.replaceChildren(); if (!c || !T) return;
  const rows = c.rows.filter(T.f).map((r) => (r.otif === 'NÃO' ? r : Object.assign({}, r, {otif: 'NÃO'})));
  const A = TC.njAgrupa(rows); if (!A.n) return;
  e.append(el('b', '', 'Ofensores: '));
  A.L.slice(0, 3).forEach((o, i) => { if (i) e.append(' · '); e.append(nome(o.motivo) + ' ' + Math.round(o.n / A.n * 100) + '%'); });
  e.title = A.L.map((o) => nome(o.motivo) + ' (' + o.resp + (o.area !== '—' ? ' · ' + o.area : '') + '): ' + o.n).join('\n');
});
// tabela por motivo + Excel
TC.njLinhas = () => { const c = TC.rsCalc ? TC.rsCalc() : null; return c ? c.rows.filter((r) => r.otif === 'NÃO') : []; };
TC.njMsg = W.__nxNjMsg || '';
dash.draw('njBox', (box) => {
  box.replaceChildren();
  const rows = TC.njLinhas(), A = TC.njAgrupa(rows);
  const head = el('div', 'nx-nj-head');
  head.append(el('h3', '', 'Não OTIF justificados · ' + TC.fmt(A.n, 'int') + (A.n === 1 ? ' pedido' : ' pedidos')));
  const b = el('button', 'nx-btn', '⬇ Baixar Excel com justificativas'); b.type = 'button'; b.disabled = !A.n; b.onclick = () => TC.njExcel(b);
  head.append(b); box.append(head);
  box.append(el('p', 'tc-sub', 'Cada pedido fora do OTIF recebe um motivo: alerta registrado no portal, ocorrência validada ou regra de horário do Performaxxi (saída do CD, chegada no 1º cliente, demora na loja anterior, inversão de sequência). Segue os filtros do Resumo do dia.'));
  if (TC.njMsg) box.append(el('p', 'nx-al-err', TC.njMsg));
  if (!A.n) { box.append(el('p', 'tc-empty', 'Nenhum pedido fora do OTIF no período.')); return; }
  const ar = new Map(); A.L.forEach((o) => { const k = o.resp === 'NEXXA' ? 'Nexxa – ' + o.area : o.resp === 'CLIENTE' ? 'Cliente' : o.resp === 'NÃO CONSIDERAR' ? 'Não considerar' : 'A definir'; ar.set(k, (ar.get(k) || 0) + o.n); });
  const chips = el('div', 'nx-nj-areas'); Array.from(ar.entries()).sort((a, c) => c[1] - a[1]).forEach(([k, n]) => { const s = el('span', 'nx-nj-area'); s.append(el('b', '', k), ' ' + n + ' (' + Math.round(n / A.n * 100) + '%)'); chips.append(s); });
  box.append(chips);
  const w = el('div', 'tc-tablewrap'), t = el('table', 'tc-table'), hr = el('tr');
  ['Motivo', 'Responsável', 'Área Nexxa', 'Pedidos', '% do não OTIF'].forEach((h) => hr.append(el('th', '', h)));
  const th = el('thead'); th.append(hr); const tb = el('tbody');
  A.L.forEach((o) => { const tr = el('tr'); [nome(o.motivo), o.resp, o.area, TC.fmt(o.n, 'int'), (o.n / A.n * 100).toFixed(1).replace('.', ',') + '%'].forEach((v, i) => tr.append(el('td', i >= 3 ? 'n' : '', v))); tb.append(tr); });
  t.append(th, tb); w.append(t); box.append(w);
});
TC.njPlanilha = (rows) => {
  const L = rows.map((r) => ({r, j: TC.njJust(r)})).filter((x) => x.j);
  const A = TC.njAgrupa(rows);
  const res = [[{v: 'Motivo', s: 'h'}, {v: 'Responsável', s: 'h'}, {v: 'Área Nexxa', s: 'h'}, {v: 'Pedidos', s: 'h'}, {v: '% do não OTIF', s: 'h'}]]
    .concat(A.L.map((o) => [o.motivo, o.resp, o.area, {v: o.n, s: 'n'}, {v: A.n ? o.n / A.n : 0, s: 'p'}]));
  const det = [['Data', 'Rota', 'Transportadora', 'Motorista', 'Placa', 'Cód. cliente', 'Cliente', 'Rede', 'Cidade/UF', 'Seq. plan.', 'Seq. real.', 'Janela', 'T.L', 'Saída prevista', 'Saída do CD', 'Chegada prevista', 'Chegada real', 'SLA janela', 'On Time', 'OTIF', 'Ocorrência', 'Indicador', 'Motivo', 'Responsável', 'Área Nexxa', 'Fonte', 'Justificativa'].map((h) => ({v: h, s: 'h'}))]
    .concat(L.map(({r, j}) => [TC.fdt(r.data), r.rota, r.transportadora || '', r.motorista || '', r.placa || '', r.codigo || '', r.cliente || '', r.grupo || '', (r.cidade || '') + (r.uf ? '/' + r.uf : ''), {v: +r.seq_planejada || 0, s: 'n'}, {v: +r.seq_realizada || 0, s: 'n'}, r.janela || '', r.tolerancia_min ? TC.fmin(+r.tolerancia_min) : '', r.saida_prevista || '', r.saida_cd || '', r.chegada_prevista || '', r.chegada_real || '', r.sla_janela || '', r.on_time || '', r.otif || '', r.ocorrencia || '', j.indicador, j.motivo, j.resp, j.area, j.fonte, j.evid]));
  return TC.xlsx([{name: 'Resumo por motivo', rows: res, widths: [52, 18, 14, 10, 14]}, {name: 'Pedidos não OTIF', rows: det, widths: [11, 12, 22, 22, 10, 12, 34, 16, 20, 8, 8, 13, 7, 16, 16, 16, 16, 9, 9, 7, 14, 22, 44, 14, 12, 12, 80]}]);
};
TC.njExcel = async (b, rows, nomeArq) => {
  if (b) b.disabled = true; TC.njMsg = W.__nxNjMsg = '';
  try {
    const R = rows || TC.njLinhas(); if (!R.length) throw new Error('vazio');
    const dl = W.claude && W.claude.use ? await W.claude.use('downloads').catch(() => null) : null;
    if (!dl) throw new Error('sem downloads');
    const F = TC.rsF || {}, d = new Date(), p2 = (n) => String(n).padStart(2, '0');
    await dl.save({filename: (nomeArq || 'nao-otif-justificativas') + '_' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + '.xlsx', data: TC.njPlanilha(R)});
  } catch (e) { if (!(e && e.code === 'declined')) { TC.njMsg = W.__nxNjMsg = 'Não foi possível gerar o Excel agora.'; dash.draw('njBox'); } }
  if (b) b.disabled = false;
};
if (TC.rsDraws) ['rsOf', 'njBox'].forEach((n) => { if (!TC.rsDraws.includes(n)) TC.rsDraws.push(n); });
// redesenha quando chegam alertas e validações (eles ficam em coleções próprias)
if (W.__nxNjT) clearInterval(W.__nxNjT);
let ult = '';
W.__nxNjT = setInterval(() => { const k = (TC.al ? TC.al.size : 0) + '|' + (TC.alCli ? TC.alCli.size : 0) + '|' + (TC.ocVal ? TC.ocVal.size : 0); if (k !== ult) { ult = k; ['rsOf', 'njBox'].forEach((n) => dash.draw(n)); } }, 3000);
})();
