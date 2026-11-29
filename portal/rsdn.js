// Resumo do dia: entregas realizadas por prazo (D+0, D+1, D+2, D+3 ou mais) = dias entre a data da carga e a chegada no cliente.
(() => {
const F = TC.rsF; if (F) F.cli = null;   // o filtro por cliente saiu do Resumo do dia
const p2 = (n) => String(n).padStart(2, '0');
const dias = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);
TC.rsDn = () => {
  const c = TC.rsCalc ? TC.rsCalc() : null; if (!c) return null;
  const o = {tot: 0, d: [0, 0, 0, 0]};
  c.rows.forEach((r) => {
    if (!TC.isEnt(r)) return;
    const bx = TC.bxDe ? TC.bxDe(r) : null, ch = String(r.chegada_real || (bx && bx.entregue_em) || '').slice(0, 10);
    if (!/^\d{4}-\d\d-\d\d$/.test(ch)) return;
    const n = Math.max(0, dias(r.data, ch)); o.d[Math.min(3, n)]++; o.tot++;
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
