// Justificativa de todo pedido fora do OTIF (regras do arquivo TARGET, aba 2): primeiro os alertas registrados
// no portal, depois a ocorrência validada e, por fim, as regras de horário do Performaxxi (saída do CD, 1º cliente,
// demora dos clientes anteriores, inversão de sequência). Mostra os ofensores nos cards do Resumo do dia,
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
  posto_fiscal: 'Parado em posto fiscal – Nexxa (Comfrio)', posto_fiscal_cli: 'Parado em posto fiscal – cliente', posto_fiscal_com: 'Parado no posto fiscal – aguardando tratativa do Comercial',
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
  loja_ant_outra: M('ATRASO CLIENTE – DEMORA NO RECEBIMENTO DOS CLIENTES ANTERIORES', 'CLIENTE', 'Comercial'), loja_ant_mesma: M('ATRASO CLIENTE – DEMORA NO RECEBIMENTO DOS CLIENTES ANTERIORES', 'CLIENTE', 'Comercial'),
  pedido_errado_cli: M('PEDIDO INSERIDO ERRONEAMENTE', 'CLIENTE', 'Comercial'), pedido_errado: M('PEDIDO INSERIDO ERRONEAMENTE', 'NEXXA', 'Comercial'),
  posto_fiscal: M('POSTO FISCAL (COMFRIO)', 'NEXXA', 'Financeiro'), posto_fiscal_cli: M('POSTO FISCAL (CLIENTE)', 'CLIENTE', 'Comercial'), posto_fiscal_com: M('POSTO FISCAL (AGUARDANDO COMERCIAL)', 'NEXXA', 'Comercial'),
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
  // Clientes anteriores da rota que receberam na janela e demoraram (≥ 60 min no local): o atraso é do cliente.
  const sq = +r.seq_realizada, spl = +r.seq_planejada;
  if (sq > 1) {
    const perm = (x) => (x.chegada_real && x.fim_atend ? TC.tmin(x.fim_atend) - TC.tmin(x.chegada_real) : (+x.min_atendimento || 0));
    const demorou = P.filter((x) => +x.seq_realizada && +x.seq_realizada < sq && (x.on_time === 'SIM' || x.sla_janela === 'SIM') && perm(x) >= TC.njLojaMin).sort((a, b) => perm(b) - perm(a));
    if (demorou.length) {
      const d0 = demorou[0];
      return Object.assign(M('ATRASO CLIENTE – DEMORA NO RECEBIMENTO DOS CLIENTES ANTERIORES', 'CLIENTE', 'Comercial'),
        {fonte: 'Performaxxi', evid: (demorou.length === 1 ? 'Cliente anterior ' : demorou.length + ' clientes anteriores demoraram para receber; o maior: ') + (d0.codigo || '') + ' ' + (d0.cliente || '') + ' (' + d0.seq_realizada + 'º, atendido na janela, ' + TC.fmin(Math.round(perm(d0))) + ' no local) · ' + cheg});
    }
  }
  if (sp !== null && sr !== null && sr - sp > TC.njSaidaTol) return Object.assign(M('ATRASO CARREGAMENTO', 'NEXXA', 'Logistica'), {fonte: 'Performaxxi', evid: 'Saída do CD às ' + hh(r.saida_cd) + ', prevista ' + hh(r.saida_prevista) + ' (+' + TC.fmin(Math.round(sr - sp)) + ') · ' + cheg});
  if (sq && spl && P.some((x) => +x.seq_planejada > spl && +x.seq_realizada && +x.seq_realizada < sq)) return Object.assign(M('INVERSÃO DE ROTA', 'NEXXA', 'Transporte'), {fonte: 'Performaxxi', evid: 'Planejado como ' + spl + 'º cliente, atendido como ' + sq + 'º · ' + cheg});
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
  rows.forEach((r) => { const j = TC.njJust(r); if (!j) return; n++; const cat = TC.njCat(j), k = j.motivo + '|' + j.resp + '|' + cat; if (!m.has(k)) m.set(k, {motivo: j.motivo, resp: j.resp, area: j.area, cat, n: 0}); m.get(k).n++; });
  return {n, L: Array.from(m.values()).sort((a, b) => b.n - a.n)};
};
const nome = (m) => m.charAt(0) + m.slice(1).toLowerCase();
// ofensores no card (SLA, On Time, OTIF)
// categoria da anomalia (para compor o nível de serviço: atingido + anomalias = 100%)
TC.njCat = (j) => {
  if (!j) return 'Sem justificativa';
  if (j.fonte === 'Ocorrência' || /^OCORR/.test(j.motivo)) return 'Ocorrência';
  if (j.resp === 'CLIENTE') return /ATRASO CLIENTE|LOJA ANTERIOR/.test(j.motivo) ? 'Atraso cliente' : 'Cliente';
  if (j.resp === 'NÃO CONSIDERAR') return 'Não considerar';
  if (j.resp !== 'NEXXA') return 'Sem justificativa';
  return {Logistica: 'Atraso operacional', Transporte: 'Atraso transporte', Comercial: 'Comercial', 'T.I': 'T.I', Financeiro: 'Financeiro', ADM: 'ADM'}[j.area] || 'Sem justificativa';
};
const CAMPO = {sla: 'sla_janela', ontime: 'on_time', otif: 'otif'};
const NOME = {sla: 'SLA janela', ontime: 'On Time', otif: 'OTIF'};
// composição do indicador sobre as entregas avaliadas
TC.njComp = (k, rowsBase) => {
  const f = CAMPO[k], aval = rowsBase.filter((r) => r[f] === 'SIM' || r[f] === 'NÃO');
  const sim = aval.filter((r) => r[f] === 'SIM').length, cats = new Map(), mot = new Map();
  aval.filter((r) => r[f] === 'NÃO').forEach((r) => {
    const j = TC.njJust(r.otif === 'NÃO' ? r : Object.assign({}, r, {otif: 'NÃO'})), c = TC.njCat(j);
    cats.set(c, (cats.get(c) || 0) + 1);
    if (!mot.has(c)) mot.set(c, new Map()); const m = mot.get(c), nm = j ? j.motivo : '—'; m.set(nm, (m.get(nm) || 0) + 1);
  });
  return {n: aval.length, sim, L: Array.from(cats.entries()).map(([c, n]) => ({c, n, mot: Array.from(mot.get(c).entries()).sort((a, b) => b[1] - a[1])})).sort((a, b) => b.n - a.n)};
};
const pc = (n, d) => (d ? (n / d * 100).toFixed(1).replace('.', ',') + '%' : '—');
dash.draw('rsOf', (e) => {
  const c = TC.rsCalc ? TC.rsCalc() : null, k = e.dataset.k;
  e.replaceChildren(); if (!c || !CAMPO[k]) return;
  const C = TC.njComp(k, c.rows); if (!C.n) return;
  const ul = el('ul', 'nx-of-l');
  const li0 = el('li', 'nx-of-ok'); li0.append(el('b', '', pc(C.sim, C.n)), el('span', '', 'atingido')); ul.append(li0);
  if (C.L.length) ul.append(el('li', 'nx-of-t', 'Não atendido devido a:'));
  C.L.forEach((o) => {
    const li = el('li'); li.append(el('b', '', pc(o.n, C.n)), el('span', '', o.c.toLowerCase()));
    li.title = o.c + ': ' + o.n + ' de ' + C.n + ' entregas\n' + o.mot.map(([m, n]) => '  ' + nome(m) + ': ' + n).join('\n');
    ul.append(li);
  });
  e.append(ul);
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
  box.append(el('p', 'tc-sub', 'Cada pedido fora do OTIF recebe um motivo: alerta registrado no portal, ocorrência validada ou regra de horário do Performaxxi (saída do CD, chegada no 1º cliente, demora dos clientes anteriores (atraso cliente), inversão de sequência). Segue os filtros do Resumo do dia.'));
  if (TC.njMsg) box.append(el('p', 'nx-al-err', TC.njMsg));
  if (!A.n) { box.append(el('p', 'tc-empty', 'Nenhum pedido fora do OTIF no período.')); return; }
  const cc = TC.rsCalc ? TC.rsCalc() : null, C = cc ? TC.njComp('otif', cc.rows) : {n: 0, sim: 0, L: []};
  const chips = el('div', 'nx-nj-areas');
  { const s0 = el('span', 'nx-nj-area nx-nj-ok'); s0.append(el('b', '', pc(C.sim, C.n)), ' OTIF atingido'); chips.append(s0); }
  C.L.forEach((o) => { const s1 = el('span', 'nx-nj-area'); s1.append(el('b', '', pc(o.n, C.n)), ' ' + o.c.toLowerCase()); chips.append(s1); });
  box.append(chips);
  const w = el('div', 'tc-tablewrap'), t = el('table', 'tc-table'), hr = el('tr');
  ['Motivo', 'Categoria', 'Responsável', 'Área Nexxa', 'Pedidos', '% das entregas', '% do não OTIF'].forEach((h) => hr.append(el('th', '', h)));
  const th = el('thead'); th.append(hr); const tb = el('tbody');
  A.L.forEach((o) => { const tr = el('tr'); [nome(o.motivo), o.cat, o.resp, o.area, TC.fmt(o.n, 'int'), pc(o.n, C.n), pc(o.n, A.n)].forEach((v, i) => tr.append(el('td', i >= 4 ? 'n' : '', v))); tb.append(tr); });
  t.append(th, tb); w.append(t); box.append(w);
});
TC.njPlanilha = (rows) => {
  const L = rows.map((r) => ({r, j: TC.njJust(r)})).filter((x) => x.j);
  const A = TC.njAgrupa(rows);
  const cc = TC.rsCalc ? TC.rsCalc() : null, base = cc ? cc.rows : rows;
  const comp = [[{v: 'Indicador', s: 'h'}, {v: 'Composição', s: 'h'}, {v: 'Entregas', s: 'h'}, {v: '% das entregas avaliadas', s: 'h'}]];
  ['sla', 'ontime', 'otif'].forEach((k) => { const C = TC.njComp(k, base); comp.push([NOME[k], 'Atingido', {v: C.sim, s: 'n'}, {v: C.n ? C.sim / C.n : 0, s: 'p'}]); C.L.forEach((o) => comp.push([NOME[k], 'Não atendido – ' + o.c.toLowerCase(), {v: o.n, s: 'n'}, {v: C.n ? o.n / C.n : 0, s: 'p'}])); comp.push(['', '', '', '']); });
  const nOtif = base.filter((r) => r.otif === 'SIM' || r.otif === 'NÃO').length;
  const res = [[{v: 'Motivo', s: 'h'}, {v: 'Categoria', s: 'h'}, {v: 'Responsável', s: 'h'}, {v: 'Área Nexxa', s: 'h'}, {v: 'Pedidos', s: 'h'}, {v: '% das entregas (OTIF)', s: 'h'}, {v: '% do não OTIF', s: 'h'}]]
    .concat(A.L.map((o) => [o.motivo, o.cat, o.resp, o.area, {v: o.n, s: 'n'}, {v: nOtif ? o.n / nOtif : 0, s: 'p'}, {v: A.n ? o.n / A.n : 0, s: 'p'}]));
  const det = [['Data', 'Rota', 'Transportadora', 'Motorista', 'Placa', 'Cód. cliente', 'Cliente', 'Rede', 'Cidade/UF', 'Seq. plan.', 'Seq. real.', 'Janela', 'T.L', 'Saída prevista', 'Saída do CD', 'Chegada prevista', 'Chegada real', 'SLA janela', 'On Time', 'OTIF', 'Ocorrência', 'Indicador', 'Categoria', 'Motivo', 'Responsável', 'Área Nexxa', 'Fonte', 'Justificativa'].map((h) => ({v: h, s: 'h'}))]
    .concat(L.map(({r, j}) => [TC.fdt(r.data), r.rota, r.transportadora || '', r.motorista || '', r.placa || '', r.codigo || '', r.cliente || '', r.grupo || '', (r.cidade || '') + (r.uf ? '/' + r.uf : ''), {v: +r.seq_planejada || 0, s: 'n'}, {v: +r.seq_realizada || 0, s: 'n'}, r.janela || '', r.tolerancia_min ? TC.fmin(+r.tolerancia_min) : '', r.saida_prevista || '', r.saida_cd || '', r.chegada_prevista || '', r.chegada_real || '', r.sla_janela || '', r.on_time || '', r.otif || '', r.ocorrencia || '', j.indicador, TC.njCat(j), j.motivo, j.resp, j.area, j.fonte, j.evid]));
  return TC.xlsx([{name: 'Nível de serviço', rows: comp, widths: [14, 40, 12, 22]}, {name: 'Resumo por motivo', rows: res, widths: [52, 20, 18, 14, 10, 18, 14]}, {name: 'Pedidos não OTIF', rows: det, widths: [11, 12, 22, 22, 10, 12, 34, 16, 20, 8, 8, 13, 7, 16, 16, 16, 16, 9, 9, 7, 14, 22, 20, 44, 14, 12, 12, 80]}]);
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
