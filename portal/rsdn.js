// Resumo do dia: entregas realizadas por prazo (D+0, D+1, D+2, D+3 ou mais) = dias entre a data de entrega planejada e a chegada no cliente.
// A data planejada é a de entrega do pedido (não a da carga): carga expedida num dia com entregas planejadas para os dias seguintes conta a partir do dia planejado.
(() => {
const F = TC.rsF;
const p2 = (n) => String(n).padStart(2, '0');
const dias = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);
// data de entrega planejada do pedido (chegada prevista do roteirizador, ajustada para o dia da janela); sem ela, a data da carga
TC.dnPlan = (r) => { const a = TC.alvoData ? TC.alvoData(r) : null; return /^\d{4}-\d\d-\d\d$/.test(a || '') ? a : r.data; };
TC.dnN = (r, ch) => Math.max(0, dias(TC.dnPlan(r), String(ch).slice(0, 10)));
TC.rsDn = () => {
  const c = TC.rsCalc ? TC.rsCalc() : null; if (!c) return null;
  const o = {tot: 0, d: [0, 0, 0, 0]};
  c.rows.forEach((r) => {
    if (!TC.isEnt(r)) return;
    const bx = TC.bxDe ? TC.bxDe(r) : null, ch = String(r.chegada_real || (bx && bx.entregue_em) || '').slice(0, 10);
    if (!/^\d{4}-\d\d-\d\d$/.test(ch)) return;
    const n = TC.dnN(r, ch); o.d[Math.min(3, n)]++; o.tot++;
  });
  return o;
};
dash.draw('rsDn', (box) => {
  const o = TC.rsDn(); box.replaceChildren(); if (!o) return;
  ['D+0', 'D+1 (24 h)', 'D+2 (48 h)', 'D+3 (acima de 48 h)'].forEach((t, i) => {
    const n = o.d[i], pc = o.tot ? n / o.tot * 100 : 0;
    const c = document.createElement('div'); c.className = 'nx-dn-card nx-dnc-' + i;
    const h = document.createElement('div'); h.className = 'nx-dn-t'; h.textContent = t;
    const b = document.createElement('div'); b.className = 'nx-dn-n'; b.textContent = TC.fmt(n, 'int');
    const s = document.createElement('div'); s.className = 'nx-dn-p'; s.textContent = pc.toFixed(1).replace('.', ',') + '% das entregas realizadas';
    const bar = document.createElement('i'); bar.className = 'nx-dn-bar'; const f = document.createElement('b'); f.style.width = pc + '%'; bar.append(f);
    c.title = t + ': ' + n + ' de ' + o.tot + ' entregas realizadas chegaram ' + (i === 0 ? 'no mesmo dia da carga' : i === 3 ? '3 ou mais dias depois da carga' : i + (i === 1 ? ' dia' : ' dias') + ' depois da carga');
    c.append(h, b, s, bar); box.append(c);
  });
});
if (TC.rsDraws && !TC.rsDraws.includes('rsDn')) TC.rsDraws.push('rsDn');
})();
// ---- Pop-up com os pedidos e rotas por trás de cada card (atrasos e D+N) ----
(() => {
const W = window;
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const hm = (s) => (s ? String(s).slice(8, 10) + '/' + String(s).slice(5, 7) + ' ' + String(s).slice(11, 16) : '—');
const dias = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);
const chegou = (r) => { const bx = TC.bxDe ? TC.bxDe(r) : null; return r.chegada_real || (bx && bx.entregue_em) || ''; };
// min depois do fim da janela no dia da chegada
const depoisFim = (r) => { const fim = String(r.janela || '').split('–')[1], c = chegou(r); if (!/^\d\d:\d\d$/.test(fim || '') || !c) return null; const a = TC.tmin(c), b = TC.tmin(c.slice(0, 10) + ' ' + fim); return a !== null && b !== null ? a - b : null; };
TC.rsPopTipos = {
  sla: {t: 'Fora do SLA janela', d: 'Entregas com SLA janela NÃO (chegaram depois do fim da janela + tolerância T.L do cliente).', f: (r) => r.sla_janela === 'NÃO'},
  ontime: {t: 'Fora do On Time', d: 'Entregas realizadas depois do horário final da janela.', f: (r) => r.on_time === 'NÃO'},
  otif: {t: 'Fora do OTIF', d: 'Entregas fora do prazo ou com ocorrência.', f: (r) => r.otif === 'NÃO'},
  d0: {t: 'Entregues em D+0', d: 'Chegaram no dia de entrega planejado (ou antes).', f: (r) => TC.isEnt(r) && chegou(r) && TC.dnN(r, chegou(r)) === 0},
  d1: {t: 'Entregues em D+1 (24 h)', d: 'Chegaram 1 dia depois da data de entrega planejada.', f: (r) => TC.isEnt(r) && chegou(r) && TC.dnN(r, chegou(r)) === 1},
  d2: {t: 'Entregues em D+2 (48 h)', d: 'Chegaram 2 dias depois da data de entrega planejada.', f: (r) => TC.isEnt(r) && chegou(r) && TC.dnN(r, chegou(r)) === 2},
  d3: {t: 'Entregues em D+3 (acima de 48 h)', d: 'Chegaram 3 ou mais dias depois da data de entrega planejada.', f: (r) => TC.isEnt(r) && chegou(r) && TC.dnN(r, chegou(r)) >= 3}
};
TC.rsPop = W.__nxRsPop || null;
TC.rsPopAbrir = (k) => { TC.rsPop = W.__nxRsPop = {k, q: ''}; document.querySelectorAll('#rs-pop').forEach((m) => { m.hidden = false; }); dash.draw('rsPopBox'); };
const fecha = () => { TC.rsPop = W.__nxRsPop = null; document.querySelectorAll('#rs-pop').forEach((m) => { m.hidden = true; }); };
dash.draw('rsPopBox', (box) => {
  const P = TC.rsPop; box.replaceChildren(); if (!P) return;
  if (String(P.k).startsWith('road:')) { roadPop(box, P); return; }
  const T = TC.rsPopTipos[P.k], c = TC.rsCalc ? TC.rsCalc() : null; if (!T || !c) return;
  const L = c.rows.filter(T.f).sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : String(a.rota).localeCompare(String(b.rota)) || (+a.seq_planejada || 0) - (+b.seq_planejada || 0)));
  const rotas = new Set(L.map((r) => r.data + '|' + r.rota));
  const head = el('div', 'nx-pop-head');
  head.append(el('h3', '', T.t + ' · ' + TC.fmt(L.length, 'int') + (L.length === 1 ? ' pedido' : ' pedidos') + ' em ' + TC.fmt(rotas.size, 'int') + (rotas.size === 1 ? ' rota' : ' rotas')));
  if (TC.njExcel && ['sla', 'ontime', 'otif'].includes(P.k)) { const xl = el('button', 'nx-btn', '⬇ Excel com justificativas'); xl.type = 'button'; xl.onclick = () => TC.njExcel(xl, L.map((r) => (r.otif === 'NÃO' ? r : Object.assign({}, r, {otif: 'NÃO'}))), 'nao-' + P.k + '-justificativas'); head.append(xl); }
  const x = el('button', 'nx-btn nx-btn-sec', 'Fechar'); x.type = 'button'; x.onclick = fecha; head.append(x);
  box.append(head, el('p', 'tc-sub', T.d + ' Segue os filtros do Resumo do dia.'));
  // por rota
  const pr = new Map(); L.forEach((r) => { const k = r.data + '|' + r.rota; if (!pr.has(k)) pr.set(k, {r, n: 0}); pr.get(k).n++; });
  const top = Array.from(pr.values()).sort((a, b) => b.n - a.n).slice(0, 12);
  if (top.length) { const rl = el('div', 'nx-pop-rotas'); rl.append(el('b', '', 'Rotas com mais pedidos: ')); top.forEach((o, i) => rl.append((i ? ' · ' : '') + o.r.rota + ' ' + TC.fdt(o.r.data).slice(0, 5) + ' (' + o.n + ')')); box.append(rl); }
  const bs = el('input', 'nx-input nx-pop-busca'); bs.type = 'search'; bs.placeholder = 'Filtrar por rota, cliente, motorista ou transportadora'; bs.value = P.q;
  box.append(bs);
  const wrap = el('div', 'tc-tablewrap nx-pop-tab'), tb = el('table', 'tc-table'), th = el('tr');
  const just = TC.njJust && ['sla', 'ontime', 'otif'].includes(P.k);
  ['Data', 'Rota', 'Transportadora', 'Motorista', 'Cliente', 'Janela', 'Chegada', 'Após fim da janela', 'Ocorrência'].concat(just ? ['Motivo', 'Responsável · área', 'Justificativa'] : []).forEach((h) => th.append(el('th', '', h)));
  const thead = el('thead'); thead.append(th); const tbody = el('tbody'); tb.append(thead, tbody); wrap.append(tb); box.append(wrap);
  const pinta = () => {
    const q = P.q.trim().toLowerCase(), V = L.filter((r) => !q || [r.rota, r.cliente, r.codigo, r.motorista, r.transportadora].join(' ').toLowerCase().includes(q));
    tbody.replaceChildren(...V.slice(0, 500).map((r) => {
      const tr = el('tr'), dm = depoisFim(r);
      [TC.fdt(r.data).slice(0, 5), r.rota, r.transportadora || '—', r.motorista || '—', (r.codigo ? r.codigo + ' · ' : '') + (r.cliente || ''), r.janela || '—', hm(chegou(r)), dm === null ? '—' : dm > 0 ? '+' + TC.fmin(dm) : 'no prazo', r.ocorrencia || '—'].forEach((v, i) => tr.append(el('td', i === 7 && dm > 0 ? 'nx-pop-atr' : '', v)));
      if (just) { const j = TC.njJust(r.otif === 'NÃO' ? r : Object.assign({}, r, {otif: 'NÃO'})); tr.append(el('td', 'nx-pop-mot', j ? j.motivo : '—'), el('td', '', j ? j.resp + (j.area && j.area !== '—' ? ' · ' + j.area : '') : '—'), el('td', 'nx-pop-ev', j ? j.fonte + ': ' + j.evid : '—')); }
      return tr;
    }));
    if (V.length > 500) { const tr = el('tr'), td = el('td', 'tc-empty', 'Mostrando 500 de ' + V.length + '. Use o filtro acima.'); td.colSpan = just ? 12 : 9; tr.append(td); tbody.append(tr); }
    if (!V.length) { const tr = el('tr'), td = el('td', 'tc-empty', 'Nenhum pedido.'); td.colSpan = just ? 12 : 9; tr.append(td); tbody.append(tr); }
  };
  bs.oninput = () => { P.q = bs.value; P.foco = true; dash.draw('rsPopBox'); };
  pinta();
  if (P.foco) setTimeout(() => { bs.focus(); const n = bs.value.length; try { bs.setSelectionRange(n, n); } catch (e) { /* segue */ } }, 0);
});
// Barra de progresso por data prevista: pendências do dia (ou dos próximos dias) com carregamento, entrega planejada e previsão
const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const roadPop = (box, P) => {
  const g = dash.data('entregas_cliente'); if (g.status !== 'ok') return;
  const k = P.k.slice(5), h = TC.hojeISO(), am = (() => { const a = h.split('-').map(Number); return iso(new Date(a[0], a[1] - 1, a[2] + 1)); })();
  const ehNos = (r) => /^NOS-/i.test(String(r.codigo || '').trim()) || /(^|\s)NOS(\s|$)|GRUPONOS/i.test(String(r.grupo || ''));
  if (P.semNos === undefined) P.semNos = !!W.__nxRoadSemNos;
  const L0 = g.data.filter((r) => { const p = TC.dnPrev(r); return (k === 'fut' ? p >= am : p === k) && !TC.isEnt(r) && r.situacao !== 'Devolução total'; });
  const nNos = L0.filter(ehNos).length;
  const L = L0.filter((r) => !P.semNos || !ehNos(r))
    .map((r) => ({r, p: TC.prevAtual(r)})).sort((a, b) => String(a.r.codigo).localeCompare(String(b.r.codigo)) || (a.r.data < b.r.data ? -1 : 1));
  const titulo = k === 'fut' ? 'Pendências com entrega prevista a partir de ' + am.slice(8, 10) + '/' + am.slice(5, 7) : 'Pendências com entrega prevista para ' + TC.fdt(k);
  const head = el('div', 'nx-pop-head'); head.append(el('h3', '', titulo + ' · ' + TC.fmt(L.length, 'int') + (L.length === 1 ? ' pedido' : ' pedidos')));
  const x = el('button', 'nx-btn nx-btn-sec', 'Fechar'); x.type = 'button'; x.onclick = fecha; head.append(x);
  box.append(head, el('p', 'tc-sub', 'Pedidos ainda não concluídos (sem devoluções). Não depende dos filtros do Resumo do dia.'));
  const bs = el('input', 'nx-input nx-pop-busca'); bs.type = 'search'; bs.placeholder = 'Pesquisar pelo código da loja (ou nome, rede, rota)'; bs.value = P.q; bs.setAttribute('aria-label', 'Pesquisar pelo código da loja');
  const fl = el('label', 'nx-pop-flag'), cb = el('input'); cb.type = 'checkbox'; cb.checked = !P.semNos;
  cb.onchange = () => { P.semNos = W.__nxRoadSemNos = !cb.checked; P.foco = false; dash.draw('rsPopBox'); };
  fl.append(cb, ' Incluir entregas do cliente NOS (' + TC.fmt(nNos, 'int') + ')');
  const lin = el('div', 'nx-pop-linha'); lin.append(bs, fl); box.append(lin);
  const wrap = el('div', 'tc-tablewrap nx-pop-tab'), tb = el('table', 'tc-table'), th = el('tr');
  ['Cód. loja', 'Loja', 'Rede', 'Rota', 'Data do carregamento', 'Entrega planejada', 'Previsão', 'Situação'].forEach((t) => th.append(el('th', '', t)));
  const thead = el('thead'); thead.append(th); const tbody = el('tbody'); tb.append(thead, tbody); wrap.append(tb); box.append(wrap);
  const q = P.q.trim().toLowerCase(), V = L.filter(({r}) => !q || String(r.codigo || '').toLowerCase().includes(q) || [r.cliente, r.grupo, r.rota].join(' ').toLowerCase().includes(q));
  const sit = (r, p) => (p && p.tipo === 'reprog' ? 'Reprogramada' : p && p.standby ? 'Stand-by no CD' : !r.saida_cd ? 'Aguardando saída' : TC.pdCls && TC.pdCls(r) === 'atr' ? 'Atrasada' : 'Em rota');
  tbody.replaceChildren(...V.slice(0, 500).map(({r, p}) => {
    const tr = el('tr'), plan = TC.dnPrev(r);
    [r.codigo || '—', r.cliente || '—', r.grupo || '—', r.rota, TC.fdt(r.data), TC.fdt(plan) + (r.janela ? ' · ' + r.janela : ''), p && p.dt ? TC.fdt(p.dt) : '—', sit(r, p)].forEach((v, i) => { const td = el('td', i === 7 && v === 'Atrasada' ? 'nx-pop-atr' : '', v); if (i === 6 && p && TC.prevTxt) td.title = TC.prevTxt(p); tr.append(td); });
    return tr;
  }));
  if (V.length > 500) { const tr = el('tr'), td = el('td', 'tc-empty', 'Mostrando 500 de ' + V.length + '. Pesquise pelo código da loja.'); td.colSpan = 8; tr.append(td); tbody.append(tr); }
  if (!V.length) { const tr = el('tr'), td = el('td', 'tc-empty', L.length ? 'Nenhuma pendência com esse código.' : 'Nenhuma pendência para essa data.'); td.colSpan = 8; tr.append(td); tbody.append(tr); }
  bs.oninput = () => { P.q = bs.value; P.foco = true; dash.draw('rsPopBox'); };
  if (P.foco) setTimeout(() => { bs.focus(); const n = bs.value.length; try { bs.setSelectionRange(n, n); } catch (e) { /* segue */ } }, 0);
};
document.querySelectorAll('[data-draw=rsRoads]').forEach((g) => {
  const abre = (ev) => { const row = ev.target.closest('.nx-roadrow'); if (row && row.dataset.key) TC.rsPopAbrir('road:' + row.dataset.key); };
  g.onclick = abre; g.onkeydown = (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); abre(ev); } };
});
document.querySelectorAll('#rs-pop').forEach((m) => { m.onclick = (ev) => { if (ev.target === m) fecha(); }; m.onkeydown = (ev) => { if (ev.key === 'Escape') fecha(); }; });
// cards clicáveis: SLA, On Time, OTIF (atrasos) e os cards D+N
const liga = (sel, k) => document.querySelectorAll(sel).forEach((c) => { c.classList.add('nx-click-card'); c.tabIndex = 0; c.setAttribute('role', 'button'); c.title = 'Clique para ver os pedidos e rotas'; c.onclick = () => TC.rsPopAbrir(k); c.onkeydown = (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); TC.rsPopAbrir(k); } }; });
liga('#card-sla', 'sla'); liga('#card-ontime', 'ontime'); liga('#card-otif', 'otif');
document.querySelectorAll('[data-draw=rsDn]').forEach((g) => { g.onclick = (ev) => { const c = ev.target.closest('.nx-dn-card'); if (!c) return; const i = [0, 1, 2, 3].find((n) => c.classList.contains('nx-dnc-' + n)); if (i !== undefined) TC.rsPopAbrir('d' + i); }; });
})();
