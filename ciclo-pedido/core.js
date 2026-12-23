/* Portal de Ciclo de Pedido: leitura das planilhas e cruzamento (sem tela). */
(function (root) {
const deac = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const norm = v => deac(v).replace(/[\s_]+/g, ' ').trim().toUpperCase();
const p2 = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
const addD = (s, n) => { const [y, m, d] = s.split('-').map(Number); return iso(new Date(y, m - 1, d + n)); };
const dif = (a, b) => { const f = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((f(a) - f(b)) / 864e5); };
function num(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  let s = String(v ?? '').replace(/[^\d,.\-]/g, ''); if (!s) return 0;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s); return Number.isFinite(n) ? n : 0;
}
function data(v) {
  if (typeof v === 'number') { if (v < 40000 || v > 60000) return ''; const d = new Date((Math.floor(v) - 25569) * 864e5); return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()); }
  const s = String(v ?? '').trim();
  let y, a, d, m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) [y, a, d] = [+m[1], +m[2], +m[3]];
  else if ((m = s.match(/(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4}|\d{2})(?!\d)/))) [d, a, y] = [+m[1], +m[2], m[3].length === 2 ? 2000 + +m[3] : +m[3]];
  else if ((m = s.match(/^(?:[a-zA-Zá-ú.\-]+,?\s+)?(\d{1,2})(?:[\/\-]|\s+de\s+)(\d{1,2}|[a-zç]{3,9})\.?(?=\s|$|,)/i))) { // sem ano: vale o ano mais perto de hoje
    d = +m[1]; a = /\d/.test(m[2]) ? +m[2] : ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'].indexOf(deac(m[2]).toLowerCase().slice(0, 3)) + 1;
    const h = new Date(); y = [-1, 0, 1].map(k => h.getFullYear() + k).sort((p, q) => Math.abs(new Date(p, a - 1, d) - h) - Math.abs(new Date(q, a - 1, d) - h))[0];
  } else return '';
  return a >= 1 && a <= 12 && d >= 1 && d <= 31 ? y + '-' + p2(a) + '-' + p2(d) : '';
}
function hora(v) {
  if (typeof v === 'number') { if (v < 0) return ''; const f = v % 1, m = Math.round(f * 1440) % 1440; return v >= 1 && !f ? '' : p2(Math.floor(m / 60)) + ':' + p2(m % 60); }
  const m = String(v ?? '').match(/(\d{1,2})[:hH](\d{2})/); return m && +m[1] < 24 ? p2(m[1]) + ':' + m[2] : '';
}
const cod = v => typeof v === 'number' ? String(v) : String(v ?? '').trim().replace(/\.0$/, '');

/* campos de cada arquivo: [chave, nome na tela, nomes de coluna conhecidos] */
const CAMPOS = {
  grade: [
    ['loja', 'Código da loja', ['LOJA', 'CODIGO LOJA', 'COD LOJA', 'COD. LOJA', 'CODIGO DA LOJA', 'SIGLA']],
    ['rota', 'Rota ou sub-rota', ['SUB-ROTA', 'SUBROTA', 'SUB ROTA', 'ROTA/SUB-ROTA', 'ROTA']],
    ['rota2', 'Rota principal', ['ROTA']],
    ['hora', 'Hora de carregamento', ['HORARIO CARREGAMENTO', 'HORARIO DE CARREGAMENTO', 'HORA CARREGAMENTO', 'HORA DE CARREGAMENTO']],
    ['carreg', 'Dia de carregamento', ['CARREGAMENTO', 'DIA CARREGAMENTO', 'DIA DE CARREGAMENTO', 'DIA CARREG', 'DIA CARREG.']],
    ['entrega', 'Dia de entrega', ['DIA DE ENTREGA', 'DIA ENTREGA', 'DIAS DE ENTREGA', 'DIA']],
    ['pede', 'Dia do pedido', ['NOVO PEDE', 'PEDE', 'DIA PEDE', 'DIA DO PEDIDO', 'DIA DE PEDIDO']],
    ['transit', 'Dias de viagem', ['TRANSIT TIME', 'TRANSIT', 'TT']],
    ['lead', 'Dias do pedido à entrega', ['LEAD TIME', 'LT']],
    ['op', 'Operação', ['OPERACAO', 'TIPO OPERACAO']],
    ['transp', 'Transportadora', ['TRANSPORTADOR', 'TRANSPORTADORA']],
    ['horaE', 'Hora de entrega', ['HORARIO DE ENTREGA', 'HORARIO ENTREGA', 'H. ENTREGA']],
    ['cliente', 'Cliente', ['DESCRICAO', 'CLIENTE', 'RAZAO SOCIAL', 'NOME']]],
  captacao: [
    ['loja', 'Código da loja', ['LOJA', 'CODIGO LOJA', 'COD LOJA', 'COD. LOJA', 'CODIGO DA LOJA', 'SIGLA', 'CODIGO CLIENTE', 'COD CLIENTE', 'COD. CLIENTE', 'NOME FANTASIA', 'CODIGO']],
    ['pedido', 'Número do pedido', ['PEDIDO', 'NUMERO DO PEDIDO', 'NUM PEDIDO', 'N PEDIDO', 'Nº PEDIDO', 'NR PEDIDO', 'NUMERO PEDIDO', 'NRO PEDIDO', 'OC', 'ORDEM DE CARGA', 'ORDEM', 'NUMERO']],
    ['cliente', 'Cliente', ['CLIENTE', 'NOME CLIENTE', 'RAZAO SOCIAL', 'DESCRICAO', 'NOME']],
    ['captado', 'Data da captação', ['DATA CAPTACAO', 'DATA DA CAPTACAO', 'DT CAPTACAO', 'CAPTACAO', 'DATA PEDIDO', 'DATA DO PEDIDO', 'DT PEDIDO', 'DATA EMISSAO', 'DT EMISSAO', 'EMISSAO', 'DATA INCLUSAO', 'DATA']],
    ['pede', 'Dia da semana do pedido', ['NOVO PEDE', 'PEDE', 'DIA PEDE', 'DIA DO PEDIDO', 'DIA PEDIDO', 'DIA DA CAPTACAO', 'DIA CAPTACAO']],
    ['hora', 'Hora de carregamento', ['HORARIO CARREGAMENTO', 'HORARIO DE CARREGAMENTO', 'HORA CARREGAMENTO', 'HORA DE CARREGAMENTO', 'HORARIO CARREG', 'HORARIO CARREG.']],
    ['carreg', 'Carregamento programado', ['DATA CARREGAMENTO', 'DATA DE CARREGAMENTO', 'DATA CARREG', 'DATA CARREG.', 'DIA CARREGAMENTO', 'DIA DE CARREGAMENTO', 'CARREGAMENTO']],
    ['horaE', 'Hora de entrega', ['HORARIO DE ENTREGA', 'HORARIO ENTREGA', 'HORA ENTREGA', 'HORA DE ENTREGA', 'H. ENTREGA']],
    ['entrega', 'Entrega planejada', ['DATA ENTREGA', 'DATA DE ENTREGA', 'DT ENTREGA', 'DT. ENTREGA', 'PREVISAO ENTREGA', 'PREVISAO DE ENTREGA', 'DATA PREVISTA', 'PREVISAO', 'DIA DE ENTREGA', 'DIA ENTREGA', 'ENTREGA']],
    ['rota', 'Rota', ['SUB-ROTA', 'SUBROTA', 'ROTA', 'ROTA/SUB-ROTA']],
    ['vol', 'Volumes', ['VOLUMES', 'VOLUME', 'QTDE VOLUMES', 'TOTAL VOLUMES', 'QTDE', 'QUANTIDADE', 'QTD', 'QTE', 'CAIXAS']],
    ['peso', 'Peso (kg)', ['PESO', 'PESO BRUTO', 'PESO KG', 'PESO (KG)', 'PESO TOTAL', 'KG']],
    ['valor', 'Valor (R$)', ['VALOR', 'VALOR TOTAL', 'VLR TOTAL', 'VALOR PEDIDO', 'VL TOTAL', 'TOTAL R$']]],
  programacao: [
    ['loja', 'Código da loja', ['LOJA', 'CODIGO LOJA', 'COD LOJA', 'COD. LOJA', 'CODIGO DA LOJA', 'SIGLA']],
    ['rota', 'Rota ou sub-rota', ['SUB-ROTA', 'SUBROTA', 'SUB ROTA', 'ROTA/SUB-ROTA', 'ROTA']],
    ['rota2', 'Rota principal', ['ROTA']],
    ['data', 'Data de carregamento', ['DATA CARREGAMENTO', 'DATA DE CARREGAMENTO', 'DATA CARREG', 'DATA CARREG.', 'DT CARREGAMENTO', 'DATA EXPEDICAO', 'CARREGAMENTO', 'DATA']],
    ['hora', 'Hora de carregamento', ['HORARIO CARREGAMENTO', 'HORARIO DE CARREGAMENTO', 'HORA CARREGAMENTO', 'HORARIO CARREG', 'HORARIO CARREG.', 'HORARIO', 'HORA']],
    ['pedido', 'Número do pedido ou OC', ['OC', 'NUMERO DO PEDIDO', 'NUM PEDIDO', 'N PEDIDO', 'Nº PEDIDO', 'NR PEDIDO', 'ORDEM DE CARGA']],
    ['cliente', 'Cliente', ['DESCRICAO', 'CLIENTE', 'RAZAO SOCIAL', 'NOME']],
    ['transp', 'Transportadora', ['TRANSPORTADORA', 'TRANSPORTADOR', 'TRANSP', 'TRANSP.']],
    ['veiculo', 'Veículo', ['VEICULO', 'MODAL', 'TIPO VEICULO']],
    ['vol', 'Volumes', ['VOLUMES', 'VOLUME', 'QTDE', 'QUANTIDADE', 'QTD', 'CAIXAS']],
    ['peso', 'Peso (kg)', ['PEDIDO', 'PESO', 'PESO BRUTO', 'PESO (KG)', 'KG']],
    ['entrega', 'Data de entrega', ['DATA ENTREGA', 'DATA DE ENTREGA', 'DT ENTREGA', 'PREVISAO DE ENTREGA']],
    ['horaE', 'Hora de entrega', ['HORARIO ENTREGA', 'HORARIO DE ENTREGA', 'HORA ENTREGA', 'H. ENTREGA']],
    ['status', 'Situação da carga', ['EXPEDIDA', 'STATUS', 'SITUACAO', 'STATUS EXPEDICAO']],
    ['pos', 'Situação do veículo', ['EXPEDICAO', 'SITUACAO VEICULO']],
    ['saida', 'Data de saída', ['DATA SAIDA', 'DATA DE SAIDA', 'DT SAIDA', 'SAIDA']],
    ['saidah', 'Hora de saída', ['HORARIO DE SAIDA', 'HORARIO SAIDA', 'HORA SAIDA', 'HORA DE SAIDA']],
    ['motivo', 'Motivo de não carregar', ['LOJA NAO CARREGADA (MOTIVO)', 'LOJA NAO CARREGADA', 'MOTIVO']],
    ['motorista', 'Motorista', ['MOTORISTA']], ['placa', 'Placa', ['PLACA']]],
  separacao: [
    ['loja', 'Código da loja', ['LOJA', 'CODIGO LOJA', 'COD LOJA', 'SIGLA']],
    ['rota', 'Rota ou sub-rota', ['ROTA/SUB-ROTA', 'SUB-ROTA', 'SUBROTA', 'ROTA']],
    ['data', 'Data de carregamento', ['CARREGAMENTO', 'DATA CARREGAMENTO', 'DATA DE CARREGAMENTO', 'DATA CARREG', 'DATA']],
    ['hora', 'Hora de carregamento', ['HORARIO', 'HORARIO CARREGAMENTO', 'HORA']],
    ['status', 'Status', ['STATUS', 'SITUACAO']],
    ['pedido', 'OC ou pedido', ['OC', 'ORDEM DE CARGA', 'PEDIDO', 'NUM PEDIDO']],
    ['total', 'Volumes da linha', ['TOTAL', 'VOLUMES', 'VOLUME', 'QTDE', 'QTD']],
    ['pend', 'Volumes a separar', ['PENDENTE', 'PENDENTES', 'A SEPARAR']],
    ['conf', 'Volumes a conferir', ['PEND CONF', 'PENDENTE CONFERENCIA', 'PEND. CONF', 'PEND. CONFERENCIA', 'PENDENTE DE CONFERENCIA', 'SEPARADO', 'A CONFERIR']],
    ['ok', 'Volumes conferidos', ['OK', 'CONFERIDO', 'CONFERIDOS']],
    ['cliente', 'Cliente', ['CLIENTE', 'DESCRICAO', 'NOME']]]
};
/* "SEG", "segunda-feira", "2ª", "SEG/QUA/SEX", "diário" ou uma data: vira a lista de dias da semana (0 = domingo) */
function semana(v) {
  const dt = typeof v === 'number' || /\d{4}|\d[\/.\-]\d+[\/.\-]\d\d/.test(String(v ?? '')) ? data(v) : ''; if (dt) return [new Date(dt + 'T12:00').getDay()];
  const s = deac(v).toUpperCase(); if (/DIARI|TODOS/.test(s)) return [0, 1, 2, 3, 4, 5, 6];
  const D = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'], w = new Set();
  for (const x of s.match(/DOM|SEG|TER|QUA|QUI|SEX|SAB/g) || []) w.add(D.indexOf(x));
  if (!w.size) for (const x of s.match(/[2-6](?=\s*(ª|º|A\b|O\b|\/|,|;|-|E\b|$))/g) || []) w.add(+x - 1);
  return [...w].sort();
}
/* dia da semana vira data: o mais perto da referência, para trás (-1) ou para a frente (1) */
function diaPerto(v, ref, lado) { if (!ref || !diaSem(v) && !/^[2-6]\s*ª/.test(String(v ?? '').trim())) return ''; const w = semana(v); if (w.length !== 1) return ''; for (let i = 0; i < 7; i++) { const d = addD(ref, i * lado); if (new Date(d + 'T12:00').getDay() === w[0]) return d; } return ''; }
/* captação sempre com carregamento e entrega programados: o que faltar no arquivo vem da grade da loja */
function programarCap(cap, grade) {
  const G = new Map(); grade.forEach(x => { if (!G.has(x.l)) G.set(x.l, []); G.get(x.l).push(x); });
  const dow = d => new Date(d + 'T12:00').getDay();
  return cap.map(q => {
    let L = G.get(q.l) || []; if (!L.length || q.cd && q.ch && q.e && q.eh) return { ...q, dg: 0 };
    const rs = rotasDe(q.r), nota = x => (rs.length && (rs.includes(x.r) || rs.includes(x.r2)) ? 2 : 0) + (q.cd ? (x.w.includes(dow(q.cd)) ? 4 : 0) : !q.sd && x.pe && x.pe.includes(dow(q.d)) ? 3 : 0);
    const x = L.map(x => [nota(x), x]).sort((a, b) => b[0] - a[0])[0]; if (q.cd && x[0] < 4) return { ...q, dg: 0 };
    const g = x[1], o = { ...q, dg: q.cd ? 0 : 1 };
    if (!o.cd) { // da captação até a carga: os dias da grade; sem dia de pedido, o próximo carregamento
      if (!q.sd && x[0] >= 3 && g.lt != null && g.tt != null && g.lt >= g.tt && g.w.includes(dow(addD(q.d, g.lt - g.tt)))) o.cd = addD(q.d, g.lt - g.tt);
      else for (let i = q.sd ? 0 : 1; i < 8 && !o.cd; i++) if (g.w.includes(dow(addD(q.d, i)))) o.cd = addD(q.d, i); }
    o.ch = o.ch || g.h; if (!o.e && g.tt != null) o.e = addD(o.cd, g.tt); if (!o.eh && (!q.e || dow(o.e) === (g.we || [])[0])) o.eh = g.he || ''; return o; });
}
function mapear(tipo, cab) {
  const H = cab.map(norm), usados = new Set(), m = {};
  for (const [k, , nomes] of CAMPOS[tipo]) {
    let i = -1;
    for (const n of nomes) { i = H.findIndex((h, j) => h === n && !usados.has(j)); if (i >= 0) break; }
    if (i < 0 && k !== 'rota2') for (const n of nomes) { if (n.length < 6) continue; i = H.findIndex((h, j) => !usados.has(j) && h.startsWith(n) && !/[A-Z]/.test(h[n.length] || '')); if (i >= 0) break; }
    m[k] = i; if (i >= 0) usados.add(i);
  }
  return m;
}
/* acha a linha de cabeçalho: a que reconhece mais campos entre as 40 primeiras */
function cabecalho(tipo, linhas) {
  let melhor = { i: 0, n: -1 };
  for (let i = 0; i < Math.min(40, linhas.length); i++) {
    const r = linhas[i] || []; if (r.filter(x => String(x ?? '').trim()).length < 2) continue;
    const m = mapear(tipo, r); let n = Object.values(m).filter(x => x >= 0).length;
    if (m.loja >= 0) n += 2;
    if (n > melhor.n) melhor = { i, n, m };
  }
  // coluna "pedido" preenchida com dia da semana não é número de pedido
  if (tipo === 'captacao' && melhor.m && melhor.m.pedido >= 0) { const v = linhas.slice(melhor.i + 1, melhor.i + 400).map(r => String((r || [])[melhor.m.pedido] ?? '').trim()).filter(Boolean); if (v.length && v.filter(diaSem).length > v.length / 2) { if (melhor.m.pede < 0) melhor.m.pede = melhor.m.pedido; melhor.m.pedido = -1; } }
  // coluna "volume" com casas decimais é peso
  const m = melhor.m; if (tipo === 'programacao' && m && m.vol >= 0 && m.peso < 0) {
    const v = linhas.slice(melhor.i + 1, melhor.i + 400).map(r => (r || [])[m.vol]).filter(x => x != null && x !== '').map(num);
    if (v.length && v.filter(x => x % 1).length > v.length / 2) { m.peso = m.vol; m.vol = -1; } }
  return melhor;
}
const diaSem = v => /^(DOM|SEG|TER|QUA|QUI|SEX|SAB)(\b|UNDA|CA|RTA|NTA|TA|ADO|INGO)/.test(norm(v));
/* situação da carga na programação: s separando, c carregando ou esperando nota, e saiu, a adiada, x cancelada */
const tipoCarga = v => { v = norm(v); return !v || /^#/.test(v) ? '' : /CANCEL/.test(v) ? 'x' : /EXPEDID|EM ROTA|TRANSITO/.test(v) ? 'e' : /CARREGA|NOTA|DOCA/.test(v) ? 'c' : /SEPARA/.test(v) ? 's' : /24\s?H|ADIAD|PROXIMO DIA/.test(v) ? 'a' : ''; };
const naoSai = v => /ENTREGUE|CANCELAD|DUPLICAD|ERRAD|SEM PEDIDO/.test(norm(v));
function lerCsv(txt) {
  txt = txt.replace(/^\uFEFF/, ''); const l1 = txt.split('\n').slice(0, 5).join('\n');
  const sep = [';', '\t', ','].map(c => [l1.split(c).length, c]).sort((a, b) => b[0] - a[0])[0][1];
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < txt.length; i++) { const c = txt[i];
    if (q) { if (c === '"') { if (txt[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true; else if (c === sep) { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur.replace(/\r$/, '')); rows.push(row); row = []; cur = ''; } else cur += c; }
  if (cur || row.length) { row.push(cur.replace(/\r$/, '')); rows.push(row); }
  return rows;
}
const tipoStatus = s => { s = norm(s);
  if (/CANCEL/.test(s)) return 'x';
  if (/CONFER/.test(s) && /PEND|AGUARD|FALTA/.test(s)) return 's';
  if (/^OK\b|CONFERID|FINALIZ|CONCLU|EXPEDID/.test(s)) return 'o';
  if (/^SEPARAD/.test(s)) return 's';
  if (/ANDAMENTO|SEPARANDO|EM SEPARA/.test(s)) return 'a';
  return 'p'; };
/* transforma as linhas do arquivo em registros já somados por pedido/loja/rota */
function extrair(tipo, linhas, ini, m, diaBase, min = '') {
  const out = new Map(); let antigos = 0, ignoradas = 0, semData = 0;
  const g = (r, k) => m[k] >= 0 ? r[m[k]] : null, t = (r, k) => String(g(r, k) ?? '').trim();
  for (let i = ini + 1; i < linhas.length; i++) {
    const r = linhas[i] || []; if (!r.some(x => String(x ?? '').trim())) continue;
    let loja = norm(cod(g(r, 'loja'))); const cli = t(r, 'cliente'), rota = norm(g(r, 'rota'));
    if (!loja && tipo !== 'separacao') loja = norm(cli);
    const total = /^(SUB)?\s?TOTAL|^LOJA$/.test(loja) || /^TOTAL/.test(norm(r.find(x => String(x ?? '').trim())));
    if (total || (tipo === 'separacao' ? !loja && !rota : !loja)) { ignoradas++; continue; }
    const pedido = cod(g(r, 'pedido'));
    if (tipo === 'grade') {
      const we = semana(g(r, 'entrega')); let w = semana(g(r, 'carreg')); if (!w.length) w = we; if (!w.length) { semData++; continue; }
      const n = q => { const s = t(r, q); return s && /^\d+([.,]0+)?$/.test(s) ? num(s) : null; }, tt = n('transit'), lt = n('lead'), op = norm(g(r, 'op'));
      const k = [op, loja, rota, w.join('')].join('|');
      if (!out.has(k)) out.set(k, { k, l: loja, c: cli, d: '', w, we, h: hora(g(r, 'hora')), r: rota || norm(g(r, 'rota2')), r2: norm(g(r, 'rota2')), op, t: t(r, 'transp'), he: hora(g(r, 'horaE')), tt, lt, pe: semana(g(r, 'pede')), v: 0 });
    } else if (tipo === 'captacao') {
      // datas podem vir como dia da semana: o pedido é o último até a data de referência; carga e entrega, os próximos depois dele
      let cap = data(g(r, 'captado')); if (!cap) cap = diaPerto(g(r, 'pede') || g(r, 'captado'), diaBase, -1);
      let cd = data(g(r, 'carreg')) || diaPerto(g(r, 'carreg'), cap ? addD(cap, 1) : diaBase, 1), e = data(g(r, 'entrega')) || diaPerto(g(r, 'entrega'), cd || cap || diaBase, 1);
      const rf = cd || cap || e; if (rf && rf < min) { antigos++; continue; } if (!rf) semData++;
      const k = pedido ? pedido + '|' + loja : [loja, cap, cd, e, rota].join('|');
      let o = out.get(k); if (!o) out.set(k, o = { k, l: loja, n: pedido, c: cli, d: cap || (cd && cd < diaBase ? cd : diaBase), sd: cap ? 0 : 1, cd, ch: hora(g(r, 'hora')) || hora(g(r, 'carreg')), e, eh: hora(g(r, 'horaE')) || hora(g(r, 'entrega')), r: rota, v: 0, p: 0, $: 0 });
      o.v += num(g(r, 'vol')); o.p += num(g(r, 'peso')); o.$ += num(g(r, 'valor'));
    } else if (tipo === 'programacao') {
      const d = data(g(r, 'data')); if (d && d < min) { antigos++; continue; } if (!d) semData++;
      const k = loja + '|' + rota + '|' + (d || diaBase) + '|' + pedido;
      let o = out.get(k); if (!o) out.set(k, o = { k, l: loja, n: pedido, c: cli, d: d || diaBase, h: hora(g(r, 'hora')) || hora(g(r, 'data')), r: rota || norm(g(r, 'rota2')), r2: norm(g(r, 'rota2')), t: t(r, 'transp'), ve: t(r, 'veiculo'), v: 0, p: 0 });
      o.v += num(g(r, 'vol')); o.p = Math.round((o.p + num(g(r, 'peso'))) * 100) / 100;
      const put = (q, v) => { if (v && !/^#/.test(v)) o[q] = v; }; let sa = data(g(r, 'saida'));
      if (sa && Math.abs(dif(sa, o.d)) > 5) sa = ''; // data de saída digitada errada
      put('e', data(g(r, 'entrega'))); put('eh', hora(g(r, 'horaE'))); put('sa', sa && sa + (hora(g(r, 'saidah')) ? 'T' + hora(g(r, 'saidah')) : '')); put('s', t(r, 'status')); put('ps', t(r, 'pos')); put('mo', t(r, 'motivo')); put('mt', t(r, 'motorista')); put('pl', t(r, 'placa'));
      if (o.e && dif(o.e, o.d) < 0) delete o.e;
    } else {
      const d = data(g(r, 'data')); if (d && d < min) { antigos++; continue; } if (!d) semData++;
      const k = loja + '|' + rota + '|' + (d || diaBase) + '|' + pedido;
      let o = out.get(k); if (!o) out.set(k, o = { k, l: loja, n: pedido, c: cli, d: d || diaBase, h: hora(g(r, 'hora')) || hora(g(r, 'data')), r: rota, L: [0, 0, 0, 0], V: [0, 0, 0, 0] });
      const temV = m.pend >= 0 || m.conf >= 0 || m.ok >= 0;
      if (temV) { [num(g(r, 'pend')), num(g(r, 'conf')), num(g(r, 'ok'))].forEach((v, j) => { o.V[j] += v; if (v > 0) o.L[j]++; }); if (tipoStatus(g(r, 'status')) === 'x') o.L[3]++; }
      else { const s = tipoStatus(g(r, 'status')), v = num(g(r, 'total')); if (s === 'a') { o.L[0]++; o.an = 1; o.V[0] += v; } else { const j = { p: 0, s: 1, o: 2, x: 3 }[s]; o.L[j]++; o.V[j] += v; } }
    }
  }
  const regs = [...out.values()]; const dias = [...new Set(regs.map(x => x.d).filter(Boolean))].sort();
  return { regs, dias, ignoradas, semData, antigos, lidas: linhas.length - ini - 1 - ignoradas };
}
/* junta as importações da mais antiga para a mais nova */
function consolidar(lotes) {
  const M = new Map();
  for (const l of lotes.slice().sort((a, b) => a.em - b.em)) {
    if (l.modo === 'rep' && l.tipo === 'grade') M.clear(); else if (l.modo === 'rep') { const D = new Set(l.dias); for (const [k, v] of M) if (D.has(v.d) && !(l.grupo && v.grupo === l.grupo)) M.delete(k); }
    for (const r of l.regs) M.set(r.k, { ...r, em: l.em, grupo: l.grupo });
  }
  return [...M.values()];
}
const rotasDe = s => String(s || '').split('/').map(x => x.trim()).filter(Boolean);
const semModal = r => r.replace(/^([A-Z]{2})[A-Z]{2}(?=\d)/, '$1'); // RPTQ455 e RPHR455: mesma rota, outro veículo
const mesmaRota = (a, b) => a.some(x => b.includes(x));
/* casa A com B, um para um, do melhor par para o pior */
function parear(A, B, custo) {
  const idx = new Map(); B.forEach((b, j) => { if (!idx.has(b.l)) idx.set(b.l, []); idx.get(b.l).push(j); });
  const P = []; A.forEach((a, i) => (a.l ? idx.get(a.l) || [] : []).forEach(j => { const c = custo(a, B[j]); if (c != null) P.push([c, i, j]); }));
  P.sort((x, y) => x[0] - y[0] || x[1] - y[1]); const ia = new Set(), jb = new Set(), R = new Map();
  for (const [, i, j] of P) if (!ia.has(i) && !jb.has(j)) { ia.add(i); jb.add(j); R.set(i, j); }
  return { R, usados: jb };
}
const ETAPAS = [
  { id: 'grade', n: 'Grade fixa', d: 'entrega fixa da grade, sem pedido captado', g: 'Comercial' },
  { id: 'captacao', n: 'Captação', d: 'só captado, sem programação', g: 'Comercial' },
  { id: 'programado', n: 'Programado', d: 'com rota, separação não começou', g: 'No CD' },
  { id: 'separacao', n: 'Separação e conferência', d: 'separando ou esperando conferir', g: 'No CD' },
  { id: 'expedicao', n: 'Pronto no CD', d: 'conferido ou carregando, não saiu', g: 'No CD' },
  { id: 'rota', n: 'Em rota', d: 'saiu do CD, não entregue', g: 'Na rua' },
  { id: 'entregue', n: 'Entregue', d: 'baixado na Torre', g: 'Concluído' }];
function etapaSep(s) { const [p, c, o, x] = s.L; if (!p && !c && !o) return x ? 'cancelado' : 'programado'; if (p) return c || o || s.an ? 'separacao' : 'programado'; return c ? 'separacao' : 'expedicao'; }
/* quanto do pedido já foi separado e conferido, de 0 a 1; null quando o controle de separação não traz o pedido */
function pctSep(o) {
  const s = o.s, cg = o.p ? tipoCarga(o.p.s) : '';
  if (['rota', 'entregue'].includes(o.et)) return [1, 1];
  if (s) { const x = s.V[0] + s.V[1] + s.V[2] ? s.V : s.L, t = x[0] + x[1] + x[2]; if (t) return [(x[1] + x[2]) / t, x[2] / t]; }
  if (o.et === 'expedicao' || cg === 'c') return [1, 1]; return null;
}
/* da rota: pesa pelos volumes de cada pedido quando todos têm; senão, cada pedido vale igual */
function pctRota(l) {
  const r = l.find(o => o.sepRota && !['rota', 'entregue'].includes(o.et)); if (r && l.every(o => o.sepRota && o.s === r.s && !['rota', 'entregue'].includes(o.et))) return pctSep(r);
  const P = l.map(pctSep); if (P.some(x => !x)) return null;
  const w = l.map(o => o.s && !o.sepRota ? o.s.V[0] + o.s.V[1] + o.s.V[2] : 0), ok = w.every(x => x > 0), t = ok ? w.reduce((a, b) => a + b, 0) : l.length;
  return [0, 1].map(j => P.reduce((a, x, i) => a + x[j] * (ok ? w[i] : 1), 0) / t);
}

function cruzar({ cap = [], prog = [], sep = [], torre = null, grade = [], gradeToda = null, dias = 7, datas = null, agora = new Date(), inicio, temCap = cap.length > 0 }) {
  // filtro por datas: cd a ca = carregamento programado, ed a ea = entrega planejada
  const passa = (c, e) => { const z = datas, dentro = (x, a, b) => (!a && !b) || (!!x && (!a || x >= a) && (!b || x <= b)); return dentro(c, z.cd, z.ca) && dentro(e, z.ed, z.ea); };
  const hoje = iso(agora), agoraS = hoje + 'T' + p2(agora.getHours()) + ':' + p2(agora.getMinutes());
  // entregas da Torre
  const RT = new Map(); let T = []; const RP = new Map();
  if (torre) {
    for (const [d, r, tr, st, ini, fim, al] of torre.r) RT.set(d + '|' + r, { d, r, tr, st, ini, fim, al });
    for (const [d, r, c, nd, tp, ob] of torre.p || []) RP.set(d + '|' + r + '|' + norm(c), { nd, tp, ob });
    T = torre.e.map(([d, r, c, cli, sit, ch, prev, repo, k]) => ({ d, r, rs: [r], l: norm(c), c: cli || '', sit, ch, prev, repo, id: k ? String(k).split('|').slice(2).join('|') : '', rt: RT.get(d + '|' + r) || {}, rp: RP.get(d + '|' + r + '|' + norm(c)) }));
    T.forEach(t => { t.saiu = !!t.rt.ini || (t.rt.st && t.rt.st !== 'StandBy') || !!t.ch; });
    // carga que não saiu e reapareceu depois: vale só a mais nova
    const por = new Map(); T.forEach(t => { if (!por.has(t.l)) por.set(t.l, []); por.get(t.l).push(t); });
    T = T.filter(t => t.saiu || !por.get(t.l).some(u => u.d > t.d && dif(u.d, t.d) <= 7 && (u.r === t.r || (t.rp && t.rp.nd && u.d >= t.rp.nd))));
  }
  // até onde a captação importada vai: depois disso, falta de captação não é pedido não captado
  const capAte = cap.reduce((m, q) => { const d = q.sd ? q.cd : q.d; return d && d > m ? d : m; }, '');
  const cobre = f => temCap && !!capAte && (f.pd || addD(f.d, -1)) <= capAte;
  cap = programarCap(cap, gradeToda || grade);
  const cr = (a, b, ra, rb, lo, hi) => { const x = dif(b.d, a.d), igual = mesmaRota(ra, rb); if (x < lo || x > hi) return null; if (!igual && (x < 0 || x > 3)) return null; return Math.abs(x) + (igual ? 0 : 3); };
  const rP = p => [...new Set([...rotasDe(p.r), ...rotasDe(p.r2)])];
  // cargas = programação + separação + Torre
  const lojaSep = sep.filter(s => s.l), rotaSep = sep.filter(s => !s.l);
  const C = prog.map(p => ({ l: p.l, d: p.d, prog: p, rs: rP(p) }));
  const comPed = new Map(); prog.forEach((p, i) => { if (p.n) comPed.set(p.l + '|' + p.n, i); });
  const restoSep = []; for (const s of lojaSep) { const i = s.n ? comPed.get(s.l + '|' + s.n) : undefined; if (i !== undefined && !C[i].sep) C[i].sep = s; else restoSep.push(s); }
  // várias OCs da mesma loja, rota e dia formam uma carga só
  const juntas = new Map(); for (const s of restoSep) { const k = s.l + '|' + s.r + '|' + s.d; const o = juntas.get(k); if (!o) juntas.set(k, { ...s, L: s.L.slice(), V: s.V.slice(), ns: s.n ? [s.n] : [] }); else { s.L.forEach((v, j) => o.L[j] += v); s.V.forEach((v, j) => o.V[j] += v); if (s.n) o.ns.push(s.n); o.an = o.an || s.an; } }
  const J = [...juntas.values()], livres = C.filter(c => !c.sep);
  const a1 = parear(livres, J, (c, s) => cr(c, s, c.rs, rotasDe(s.r), -2, 2)); a1.R.forEach((j, i) => { livres[i].sep = J[j]; });
  J.forEach((s, j) => { if (!a1.usados.has(j)) C.push({ l: s.l, d: s.d, sep: s, rs: rotasDe(s.r) }); });
  const a2 = parear(C, T, (c, t) => cr(c, t, c.rs, t.rs, -1, 5)); a2.R.forEach((j, i) => { C[i].t = T[j]; });
  T.forEach((t, j) => { if (!a2.usados.has(j)) C.push({ l: t.l, d: t.d, t, rs: t.rs }); });
  // programação que não saiu e foi refeita em outro dia: vale a mais nova
  const progL = new Map(); C.forEach(c => { if (c.prog) { if (!progL.has(c.l)) progL.set(c.l, []); progL.get(c.l).push(c); } });
  const saiuP = p => !p.mo && (tipoCarga(p.s) === 'e' || !!p.sa);
  for (let i = C.length - 1; i >= 0; i--) { const c = C[i], p = c.prog; if (!p || c.t || c.sep || saiuP(p)) continue; const solto = p.mo || tipoCarga(p.s) === 'a';
    if (progL.get(c.l).some(u => { const x = dif(u.d, c.d); return x > 0 && (mesmaRota(u.rs, c.rs) ? x <= 10 : solto && x <= 5); })) C.splice(i, 1); }
  // separação só por rota: vale para as lojas da rota
  for (const c of C) if (!c.sep) { const s = rotaSep.find(s => mesmaRota(rotasDe(s.r), c.rs) && Math.abs(dif(s.d, c.t ? c.t.d : c.d)) <= 1); if (s) c.sepR = s; }
  C.forEach(c => { c.dd = c.t ? c.t.d : c.d; });
  // captação encaixa na carga pelo pedido; sem ele, pela loja e data
  const porL = new Map(), porN = new Map(); C.forEach(c => { if (!porL.has(c.l)) porL.set(c.l, []); porL.get(c.l).push(c); for (const n of [c.prog && c.prog.n, ...((c.sep && (c.sep.ns || [c.sep.n])) || [])]) if (n) porN.set(c.l + '|' + n, c); });
  const R = [];
  // com carregamento programado, cada pedido vai para a carga da mesma loja mais perto dessa data
  const Q = cap.filter(q => q.cd && !(q.n && porN.has(q.l + '|' + q.n))), livresQ = C.map(c => ({ l: c.l, d: c.dd, rs: c.rs, c }));
  const pq = parear(Q, livresQ, (q, c) => { const x = dif(c.d, q.cd), m = mesmaRota(rotasDe(q.r), c.rs), pp = c.c.prog ? c.c.prog.p : 0; if (pp > 20 && Math.abs(pp - q.p) < pp * .006 && Math.abs(x) <= 6) return Math.abs(x) / 10; /* mesmo peso: é o mesmo pedido */ const n = !m && rotasDe(q.r).some(r => c.rs.some(z => semModal(z) === semModal(r))); return (m || n) && x >= -2 && x <= 5 || x >= -1 && x <= 1 ? Math.abs(x) + (m ? 0 : n ? .5 : 3) : null; }), porQ = new Map(); pq.R.forEach((j, i) => porQ.set(Q[i], livresQ[j].c));
  for (const q of cap) {
    let c = q.n ? porN.get(q.l + '|' + q.n) : null, v = c ? 'pedido' : '';
    if (!c && q.cd) { c = porQ.get(q) || (porL.get(q.l) || []).find(x => x.dd === q.cd && mesmaRota(rotasDe(q.r), x.rs)) || null; v = c ? 'loja' : ''; }
    else if (!c) { let m = null; for (const x of porL.get(q.l) || []) {
        const dc = dif(x.dd, q.d); if (dc < 0 || dc > 15) continue; if (dc === 0 && x.t && x.t.saiu) continue;
        let k; if (q.e) { const de = dif(x.dd, q.e); if (de < -5 || de > 4) continue; k = Math.abs(de) + (de > 0 ? .5 : 0); } else { if (dc > 10) continue; k = dc || 4; }
        if (q.r && !mesmaRota(rotasDe(q.r), x.rs)) k += 2;
        if (!m || k < m[0]) m = [k, x]; }
      if (m) { c = m[1]; v = 'loja'; } }
    if (!c && q.hist) continue; // linha do Histórico que foi refeita em outra data: vale a carga nova
    if (c) c.temCap = 1; R.push({ cap: q, c, v });
  }
  C.forEach(c => { if (!c.temCap) R.push({ cap: null, c, v: '' }); });
  // dia sem programação importada ainda não é falta de programação
  const ultProg = prog.reduce((m, p) => p.d > m ? p.d : m, '') || hoje;
  // etapa, datas e alertas
  const out = [], todos = [];
  for (const { cap: q, c, v } of R) {
    const p = c && c.prog, s = c && (c.sep || c.sepR), t = c && c.t, rt = t ? t.rt : {};
    const o = { q, p, s, t, v, sepRota: !!(c && !c.sep && c.sepR), loja: c ? c.l : q.l, cliente: (t && t.c) || (p && p.c) || (q && q.c) || (s && s.c) || '', rota: (t && t.r) || (p && p.r) || (s && s.r) || (q && q.r) || '',
      pedido: (q && q.n) || (p && p.n) || (s && s.n) || '', transp: rt.tr || (p && p.t) || '', vol: (q && q.v) || (p && p.v) || (c && c.sep ? s.V[0] + s.V[1] + s.V[2] : 0), peso: (q && q.p) || (p && p.p) || 0, valor: (q && q.$) || 0 };
    o.rede = /-/.test(o.loja) ? o.loja.split('-')[0] : 'Outras';
    const cg = p ? tipoCarga(p.s) : '', nc = !!(p && p.mo) && !(t && t.saiu && /MECANIC/.test(norm(p.mo))) /* quebrou, mas a rota já está rodando na Torre */, fora = p && saiuP(p), I = x => ETAPAS.findIndex(e => e.id === x);
    if (t && t.sit && t.sit !== 'Pendente') o.et = 'entregue';
    else if (nc && !(t && t.ch)) o.et = naoSai(p.mo) ? 'cancelado' : 'programado';
    else if (t && t.saiu || fora) o.et = 'rota';
    else if (cg === 'x') o.et = 'cancelado';
    else if (s || cg === 's' || cg === 'c') { const a = s ? etapaSep(s) : 'programado', b = cg === 'c' ? 'expedicao' : cg === 's' ? 'separacao' : 'programado'; o.et = a === 'cancelado' ? a : I(a) > I(b) ? a : b; }
    else o.et = !c ? 'captacao' : !t && !cg && dif(hoje, c.d) > 2 ? 'semreg' : 'programado';
    o.sit = p ? [p.s, p.mo && 'não carregada: ' + p.mo].filter(Boolean).join(', ') : ''; o.nc = nc && o.et === 'programado'; o.conf = !!(o.et === 'separacao' && s && !s.L[0] && s.L[1]);
    o.captado = q && !q.sd ? q.d : ''; o.pedEntrega = q ? q.e : '';
    o.carreg = c ? (p ? p.d : s && !o.sepRota ? s.d : c.dd) : q.cd || ''; o.carregH = (p && p.h) || (s && s.h) || (q && q.cd === o.carreg && q.ch) || ''; o.pelaGrade = !c && !!q.dg;
    o.saida = !nc && p && p.sa ? p.sa : t && t.saiu && rt.ini ? t.d + 'T' + rt.ini : ''; o.prev = (t && t.prev) || (p && p.e) || (q && q.e) || ''; o.prevH = (p && p.e === o.prev && p.eh) || (q && q.e === o.prev && q.eh) || ''; o.cheg = (t && t.ch) || '';
    o.ref = o.carreg || o.captado || (q && q.d); // um critério só de dia em todas as telas: o carregamento programado
    o.dev = !!(t && t.sit === 'Devolução total'); o.oco = !!(t && t.sit === 'Entregue com ocorrência');
    const A = o.al = [], aberto = !['entregue', 'cancelado', 'semreg'].includes(o.et); o.aberto = aberto;
    if (o.nc) A.push('naocar'); if (o.et === 'semreg') A.push('semreg'); if (o.et === 'rota' && !t && torre) A.push('semtorre'); if (o.et === 'rota' && t && !t.saiu) A.push('semapp');
    if (o.et === 'captacao' && (q.cd ? q.cd <= ultProg : dif(hoje, q.d) >= 2 || (q.e && dif(q.e, hoje) <= 1))) A.push('semprog');
    if (['programado', 'separacao', 'expedicao'].includes(o.et) && (o.carregH ? o.carreg + 'T' + o.carregH < agoraS : o.carreg < hoje)) A.push('atrasocd');
    if (o.et === 'rota' && rt.st === 'Concluida') A.push('encerrada');
    else if (o.et === 'rota' && o.prev && o.prev < hoje) A.push('prazo');
    if (o.dev) A.push('devol');
    if (!q && temCap && aberto) A.push('semcap');
    todos.push(o);
  }
  // entregas fixas da grade: cada loja, em cada dia em que carrega. Sobra dois dias de cada lado para o pedido de um dia não valer como o do vizinho.
  const F = [];
  let de = datas ? datas.cd || (datas.ed ? addD(datas.ed, -12) : inicio || hoje) : inicio && inicio < hoje ? inicio : hoje, ate = addD(hoje, dias - 1); if (de > hoje) de = hoje;
  if (datas) { const z = datas.ca || datas.ea || addD(hoje, 14); if (z > ate) ate = z; } if (dif(ate, de) > 90) ate = addD(de, 90);
  for (let i = -2, n = dif(ate, de) + 2; i <= n; i++) { const d = addD(de, i), w = new Date(d + 'T12:00').getDay();
    for (const x of grade) if (x.w.includes(w)) { let e = x.tt != null ? addD(d, x.tt) : ''; if (!e && x.we && x.we.length) for (let j = 0; j < 7 && !e; j++) if (x.we.includes((w + j) % 7)) e = addD(d, j);
      let pd = x.lt != null && e ? addD(e, -x.lt) : ''; if (!pd && x.pe && x.pe.length) for (let j = 1; j < 8 && !pd; j++) if (x.pe.includes((w - j + 7) % 7)) pd = addD(d, -j);
      F.push({ l: x.l, d, e, pd, x, rs: rP(x) }); } }
  const O = todos.filter(o => o.et !== 'cancelado' && o.et !== 'semreg').map(o => ({ l: o.loja, o, rs: rotasDe(o.rota) }));
  const pg = parear(F, O, (f, { o, rs }) => {
    const m = (mesmaRota(f.rs, rs) ? 0 : .5) + (o.q ? 0 : .2);
    if (o.carreg) { const x = Math.abs(dif(o.ref, f.d)); return x <= 1 ? x + m : null; }
    if (o.pedEntrega) { const x = Math.abs(dif(o.pedEntrega, f.e || f.d)); return x <= 1 ? x + m : null; }
    if (f.pd) { const x = Math.abs(dif(o.q.d, f.pd)); return x <= 2 ? 1 + x / 10 + m : null; }
    const x = dif(f.d, o.q.d); return x >= 0 && x <= 6 ? 1 + x / 10 + m : null; });
  const GD = new Map(), fix = [];
  F.forEach((f, i) => { const j = pg.R.get(i), tem = j !== undefined; if (tem) { const o = O[j].o; o.gr = f; if (!o.q && cobre(f)) { o.al = o.al.filter(a => a !== 'semcap'); if (!o.al.includes('semped')) o.al.unshift('semped'); } } if (f.d < de || f.d > ate) return; const vis = !datas || passa(f.d, f.e), reg = tem ? null : falta(f); if (vis) fix.push({ d: f.d, o: tem ? O[j].o : null, reg }); if (datas ? !passa(f.d, f.e) : f.d < hoje || dif(f.d, hoje) >= dias) return;
    if (!GD.has(f.d)) GD.set(f.d, { d: f.d, tot: 0, com: 0 }); const z = GD.get(f.d); z.tot++; if (tem) { z.com++; return; }
    out.push(reg); });
  function falta(f) { return { q: null, p: null, s: null, t: null, v: '', gr: f, loja: f.l, cliente: f.x.c, rota: f.x.r, pedido: '', transp: f.x.t || '', vol: 0, peso: 0, valor: 0, rede: /-/.test(f.l) ? f.l.split('-')[0] : 'Outras', et: 'grade', aberto: true,
      captado: '', pedEntrega: '', carreg: f.d, carregH: f.x.h, saida: '', prev: f.e, prevH: f.x.he || '', pelaGrade: true, cheg: '', ref: f.d, dc: f.d, de: f.e, deH: f.x.he || '', al: cobre(f) && (f.pd ? f.pd < hoje : dif(f.d, hoje) <= 1) ? ['semped'] : [] }; }
  out.fix = fix;
  // sem linhas duplicadas: a mesma loja, rota e dia vira uma linha só, e captação repetida de uma carga que já existe some
  { const I = x => ETAPAS.findIndex(e => e.id === x), base = r => (r || '').replace(/-[A-Z0-9]$/, ''), dia = o => o.carreg || (o.gr && o.gr.d) || '', fora = new Map();
    const junta = (k, x) => { const ns = [k.pedido, x.pedido].join(', ').split(', ').filter(Boolean); k.pedido = [...new Set(ns)].join(', ');
      if (x.q && !k.q) { k.q = x.q; k.captado = x.captado; k.al = k.al.filter(a => a !== 'semcap' && a !== 'semped'); }
      if (!k.gr && x.gr) k.gr = x.gr; k.dup = (k.dup || 0) + 1 + (x.dup || 0); fora.set(x, k); };
    const G = new Map();
    for (const o of todos) { if (o.et === 'grade') continue; const k = o.loja + '|' + o.rota + '|' + dia(o); if (!G.has(k)) G.set(k, []); G.get(k).push(o); }
    for (const l of G.values()) { if (l.length < 2) continue; l.sort((a, b) => I(b.et) - I(a.et));
      const k = l[0], soCap = l.every(o => o.et === 'captacao'), vistos = new Set([(k.pedido || '') + '|' + k.peso]);
      for (const x of l.slice(1)) { const id = (x.pedido || '') + '|' + x.peso; if (soCap && !vistos.has(id)) { k.peso += x.peso; k.vol += x.vol; } vistos.add(id); junta(k, x); } }
    const cargas = todos.filter(o => !fora.has(o) && !['captacao', 'grade', 'cancelado'].includes(o.et));
    for (const q of todos) { if (q.et !== 'captacao' || fora.has(q) || !dia(q)) continue;
      const c = cargas.filter(o => o.loja === q.loja && dia(o) && Math.abs(dif(dia(o), dia(q))) <= 2 && (base(o.rota) === base(q.rota) || !o.q)).sort((a, b) => Math.abs(dif(dia(a), dia(q))) - Math.abs(dif(dia(b), dia(q))))[0];
      if (c) junta(c, q); }
    for (let i = todos.length - 1; i >= 0; i--) if (fora.has(todos[i])) todos.splice(i, 1);
    fix.forEach(f => { let o = f.o; while (o && fora.has(o)) o = fora.get(o); f.o = o; });
    out.duplicadas = fora.size; }
  // datas do pedido: a da programação ou da Torre; quem ainda não foi programado usa a da grade
  out.semData = 0;
  for (const o of todos) {
    // a data da grade é a principal
    o.dc = (o.gr && o.gr.d) || o.carreg; o.ref = o.dc || o.ref; o.de = o.prev || (o.gr ? o.gr.e : ''); o.deH = o.prevH || (o.gr && o.gr.e === o.de ? o.gr.x.he || '' : ''); postergada(o);
    if (datas) { if (!passa(o.dc, o.de)) { if (o.et === 'captacao' && ((datas.cd || datas.ca) && !o.dc || (datas.ed || datas.ea) && !o.de)) out.semData++; continue; } }
    else if (inicio && o.ref < inicio) continue;
    out.push(o);
  }
  out.fix.forEach(f => { if (f.reg) postergada(f.reg); });
  // atraso contado a partir do carregamento da grade: sem saída depois disso é atraso; 24h, 48h e 72h ou mais é carga postergada
  function postergada(o) {
    o.dg = o.dc; o.dgH = (o.gr && o.gr.x && o.gr.x.h) || o.carregH || ''; o.atrG = 0; o.post = '';
    if (!o.dg || o.et === 'grade' || ['cancelado', 'semreg', 'entregue'].includes(o.et) && !o.saida) return;
    const lim = o.dg + 'T' + (o.dgH || '23:59'), saiu = ['rota', 'entregue'].includes(o.et), fim = saiu ? o.saida : agoraS;
    if (!fim || fim <= lim) return;
    const h = (new Date(fim) - new Date(lim)) / 36e5; o.atrG = h; o.post = h < 24 ? 'atraso' : h < 48 ? '24h' : h < 72 ? '48h' : '72h';
    if (!saiu && h >= 24 && !o.al.includes('post')) o.al.push('post');
  }
  out.grade = [...GD.values()].sort((a, b) => a.d.localeCompare(b.d));
  return out;
}
const ALERTAS = {
  semped: ['Pedido não captado', 'entrega fixa da grade sem captação na data da grade'],
  post: ['Carga postergada', '24h, 48h ou 72h ou mais depois do carregamento da grade, sem sair do CD'],
  atrasocd: ['Passou da hora e não saiu do CD', 'horário ou dia de carregamento vencido'],
  prazo: ['Em rota com prazo vencido', 'data de entrega prevista já passou'],
  encerrada: ['Rota encerrada com entrega pendente', 'cobrar baixa ou devolução'],
  semprog: ['Captado sem programação', 'o dia já foi programado e a loja não está nele'],
  naocar: ['Loja não carregada', 'ficou no CD: excesso, corte, falha mecânica'],
  semtorre: ['Saiu do CD e não está na Torre', 'expedida na programação, sem entrega na Torre'],
  semapp: ['Saiu do CD e parada na Torre', 'expedida, mas a rota não foi iniciada na Torre'],
  semreg: ['Programação sem registro de saída', 'mais de 2 dias, sem situação e fora da Torre'],
  devol: ['Devolução total', 'voltou para o CD'],
  semcap: ['Em andamento sem captação', 'está na operação, mas não no arquivo de captação'] };
root.Ciclo = { programarCap, diaPerto, diaSem, pctSep, pctRota, tipoCarga, semana, norm, iso, addD, dif, num, data, hora, CAMPOS, mapear, cabecalho, lerCsv, extrair, consolidar, cruzar, ETAPAS, ALERTAS };
})(typeof window !== 'undefined' ? window : globalThis);
