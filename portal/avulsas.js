// 4.3 Entregas avulsas: entregas lançadas pelo banco (ex.: Shell Select), fora do relatório do roteirizador.
// Consulta pelo código da loja, rota, sub-rota ou NF; também aparecem na 4.1 quando o código digitado é de uma loja avulsa.
(() => {
const W = window;
const db = () => (W.claude && W.claude.use ? W.claude.use('db').catch(() => null) : Promise.resolve(null));
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const fd = (iso) => (iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '—');
TC.av = W.__nxAv || new Map(); W.__nxAv = TC.av;
TC.avF = W.__nxAvF || {q: '', st: ''}; W.__nxAvF = TC.avF;
const F = TC.avF;
const redraw = () => ['avList', 'avN', 'avCli'].forEach((n) => dash.draw(n));
if (!W.__nxAvSub) {
  W.__nxAvSub = true;
  db().then((d) => { if (!d) return; d.collection('avulsas').onSnapshot((snap) => { TC.av.clear(); snap.docs.forEach((x) => TC.av.set(x.id, Object.assign({_id: x.id}, x.data()))); redraw(); }, () => {}); });
}
const ST = {'Entregue': 'nx-av-ok', 'Em trânsito': 'nx-av-tr', 'Em transbordo': 'nx-av-tb', 'Aguardando expedição': 'nx-av-tb', 'Devolvido': 'nx-av-dv'};
const prevTxt = (a) => (a.status === 'Entregue' ? (a.entregue_em ? 'Entregue em ' + fd(a.entregue_em.slice(0, 10)) + (a.entregue_em.length > 10 ? ' ' + a.entregue_em.slice(11, 16) : '') : 'Entregue') : a.previsao_txt || (a.previsao ? 'Previsão ' + fd(a.previsao) : '—'));
const casa = (a, q) => !q || [a.codigo, a.cliente, a.rota, a.subrota, a.nf, a.cidade, a.grupo].join(' ').toLowerCase().includes(q);
// Rastreio Shell Select: além das entregas lançadas pelo banco, as entregas Shell do relatório do roteirizador
// (rede Select / Grupo Nos, lojas NOS-) das cargas dos últimos dias, com situação e previsão do portal.
TC.avDias = 10;
const chv = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
TC.avEhShell = (r) => /^(SELECT|GRUPONOS|NOS|SHELL|SHELLSELECT)$/.test(chv(r.grupo)) || /^NOS-/i.test(String(r.codigo || ''));
const fdh = (s) => (s ? s.slice(8, 10) + '/' + s.slice(5, 7) + (s.length > 10 ? ' ' + s.slice(11, 16) : '') : '');
let RT = null, RTsrc = null;
TC.avRoteirizador = () => {
  const g = dash.data('entregas_cliente'); if (g.status !== 'ok') return [];
  if (RTsrc === g.data && RT) return RT;
  const ult = g.data.reduce((a, r) => (r.data > a ? r.data : a), ''); if (!ult) return [];
  const a = ult.split('-').map(Number), d0 = new Date(a[0], a[1] - 1, a[2] - TC.avDias), ini = d0.getFullYear() + '-' + String(d0.getMonth() + 1).padStart(2, '0') + '-' + String(d0.getDate()).padStart(2, '0');
  RT = g.data.filter((r) => r.data >= ini && TC.avEhShell(r)).map((r) => {
    const ent = TC.isEnt(r), dev = r.situacao === 'Devolução total', p = !ent && TC.prevAtual ? TC.prevAtual(r) : null;
    const status = ent ? 'Entregue' : dev ? 'Devolvido' : r.saida_cd ? 'Em trânsito' : 'Aguardando expedição';
    return {_id: 'r:' + r.id, origem: 'roteirizador', grupo: 'SHELL SELECT', rota: r.rota, subrota: r.transportadora || '', codigo: r.codigo, cliente: r.cliente, cidade: r.cidade, uf: r.uf, nf: '', status, carga: r.data,
      entregue_em: ent && r.chegada_real ? r.chegada_real.slice(0, 16) : '', previsao_txt: ent ? '' : dev ? 'Devolução total' + (r.ocorrencia ? ' · ' + r.ocorrencia : '') : p && p.dt ? 'Previsão ' + fdh(p.dt) + (r.janela ? ' (janela ' + r.janela + ')' : '') : (r.janela ? 'Janela ' + r.janela : '—')};
  });
  RTsrc = g.data; return RT;
};
TC.avLista = () => Array.from(TC.av.values()).map((a) => Object.assign({origem: 'banco'}, a)).concat(TC.avRoteirizador()).sort((a, b) => String(b.carga || '').localeCompare(String(a.carga || '')) || String(a.rota).localeCompare(String(b.rota)) || String(a.subrota).localeCompare(String(b.subrota)) || String(a.cidade).localeCompare(String(b.cidade)));
dash.draw('avN', (e) => {
  const L = TC.avLista(), c = {}; L.forEach((a) => { c[a.status] = (c[a.status] || 0) + 1; });
  e.textContent = L.length ? L.length + ' entregas Shell Select (lançadas pelo banco e cargas dos últimos ' + TC.avDias + ' dias do roteirizador) · ' + Object.keys(c).map((k) => k + ' ' + c[k]).join(' · ') : 'Nenhuma entrega Shell Select no período.';
});
const linha = (a, comp) => {
  const tr = el('tr');
  const td = (t, cls) => { const c = el('td', cls, t); tr.append(c); return c; };
  td(a.codigo); td(a.cliente); td((a.cidade || '') + (a.uf ? '/' + a.uf : ''));
  if (!comp) { td(a.rota); td(a.subrota || '—'); }
  td(a.nf || '—');
  td('').append(el('span', 'nx-av-st ' + (ST[a.status] || ''), a.status));
  td(prevTxt(a));
  if (!comp && TC.alPode && a.origem !== 'roteirizador') {
    const c = td('');
    const s = el('select', 'dash-select'); s.setAttribute('aria-label', 'Alterar situação de ' + a.codigo);
    ['Em trânsito', 'Em transbordo', 'Entregue'].forEach((v) => s.append(new Option(v, v))); s.value = a.status;
    s.onchange = async () => {
      const d = await db(); if (!d) return;
      const novo = {status: s.value, editado_em: new Date().toISOString()};
      if (s.value === 'Entregue') { const n = new Date(), p2 = (x) => String(x).padStart(2, '0'); novo.entregue_em = n.getFullYear() + '-' + p2(n.getMonth() + 1) + '-' + p2(n.getDate()) + ' ' + p2(n.getHours()) + ':' + p2(n.getMinutes()); novo.previsao_txt = ''; }
      if (s.value === 'Em trânsito') { novo.previsao = new Date().toISOString().slice(0, 10); novo.previsao_txt = 'Previsão de entrega hoje, ' + fd(novo.previsao); }
      try { await d.doc('avulsas/' + a._id).update(novo); if (TC.log) TC.log('Entrega avulsa atualizada', {rota: a.rota, detalhe: a.codigo + ' · ' + a.cliente + ' · ' + a.status + ' → ' + s.value}); } catch (e) { s.value = a.status; }
    };
    c.append(s);
  }
  return tr;
};
dash.draw('avList', (box) => {
  const q = F.q.trim().toLowerCase(), L = TC.avLista().filter((a) => casa(a, q) && (!F.st || a.status === F.st));
  box.replaceChildren();
  if (!TC.av.size && !TC.avRoteirizador().length) { box.append(el('p', 'tc-empty', 'Nenhuma entrega Shell Select no período.')); return; }
  if (!L.length) { box.append(el('p', 'tc-empty', 'Nenhuma loja com esse filtro.')); return; }
  const G = new Map(); L.forEach((a) => { const k = (a.carga || '') + '|' + a.rota; if (!G.has(k)) G.set(k, []); G.get(k).push(a); });
  G.forEach((it) => { const rota = it[0].rota;
    const cx = el('div', 'nx-av-rota');
    const c = {}; it.forEach((a) => { c[a.status] = (c[a.status] || 0) + 1; });
    cx.append(el('h3', '', 'Rota ' + rota + ' · carga ' + fd(it[0].carga) + ' · ' + it.length + (it.length === 1 ? ' loja' : ' lojas') + (it[0].origem === 'roteirizador' ? '' : ' · lançada pelo banco')), el('div', 'tc-sub', Object.keys(c).map((k) => k + ': ' + c[k]).join(' · ') + ' · carga ' + fd(it[0].carga)));
    const t = el('table', 'tc-table'), hr = el('tr');
    ['Loja', 'Descrição', 'Cidade/UF', 'Rota', it[0].origem === 'roteirizador' ? 'Transportadora' : 'Sub-rota', 'NF', 'Situação', 'Entrega / previsão'].concat(TC.alPode ? ['Alterar'] : []).forEach((h) => hr.append(el('th', '', h)));
    const th = el('thead'); th.append(hr); const tb = el('tbody'); it.forEach((a) => tb.append(linha(a, false))); t.append(th, tb);
    const w = el('div', 'tc-tablewrap'); w.append(t); cx.append(w); box.append(cx);
  });
});
const chips = () => document.querySelectorAll('.nx-chip[data-av-st]').forEach((c) => c.classList.toggle('is-on', c.dataset.avSt === F.st));
document.querySelectorAll('.nx-chip[data-av-st]').forEach((c) => { c.onclick = () => { F.st = c.dataset.avSt; chips(); dash.draw('avList'); }; });
chips();
document.querySelectorAll('#av-busca').forEach((i) => { i.value = F.q; i.oninput = () => { F.q = i.value; dash.draw('avList'); }; });
// 4.1 Consulta cliente: mostra a entrega avulsa quando o código digitado é de uma loja avulsa
dash.draw('avCli', (box) => {
  box.replaceChildren();
  const inp = document.getElementById('nx-cli-input'), v = inp ? String(inp.value || '').trim().toLowerCase() : '';
  if (v.length < 3) return;
  const L = TC.avLista().filter((a) => a.origem !== 'roteirizador').filter((a) => String(a.codigo).toLowerCase() === v || String(a.codigo).toLowerCase().includes(v) || String(a.cliente).toLowerCase().includes(v)).slice(0, 20);
  if (!L.length) return;
  box.append(el('h3', '', 'Entregas avulsas (lançadas pelo banco)'));
  const t = el('table', 'tc-table'), hr = el('tr');
  ['Loja', 'Descrição', 'Cidade/UF', 'NF', 'Situação', 'Entrega / previsão'].forEach((h) => hr.append(el('th', '', h)));
  const th = el('thead'); th.append(hr); const tb = el('tbody');
  L.forEach((a) => { const tr = linha(a, true); tr.children[1].append(el('div', 'tc-sub', 'Rota ' + a.rota + (a.subrota ? ' · ' + a.subrota : ''))); tb.append(tr); });
  t.append(th, tb); const w = el('div', 'tc-tablewrap'); w.append(t); box.append(w);
});
document.querySelectorAll('#nx-cli-input').forEach((i) => i.addEventListener('input', () => dash.draw('avCli')));
})();
