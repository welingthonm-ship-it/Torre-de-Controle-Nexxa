(() => {
const W = window;
TC.mp = W.__nxMp = W.__nxMp || {quick: 'hoje', de: null, ate: null, transp: '', sit: {pend: true, oc: true, ent: true}, z: null};
const P = TC.mp;
TC.mpMerc = (lon, lat) => [lon, Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI / 180) / 2)) * 180 / Math.PI];
if (!TC.mpGeo && W.NX_BR) {
const feats = String(W.NX_BR).split(';').map((part) => {
const i = part.indexOf(':'), uf = part.slice(0, i);
const rings = part.slice(i + 1).split('|').map((r) => { let x = 0, y = 0; return r.split(',').map((p, k) => { const [a, b] = p.split(' ').map(Number); x = k ? x + a : a; y = k ? y + b : b; return TC.mpMerc(x / 20, y / 20); }); });
return {type: 'Feature', properties: {uf}, geometry: {type: 'MultiPolygon', coordinates: rings.map((r) => [r])}};
});
TC.mpGeo = {type: 'FeatureCollection', features: feats};
}
TC.mpDias = () => { const g = dash.data('resumo_dia'); return g.status === 'ok' ? g.data.map((r) => r.data).sort() : []; };
TC.mpRange = () => {
const d = TC.mpDias(); if (!d.length) return null;
const hi = d[d.length - 1]; let de = P.de, ate = P.ate;
if (P.quick === 'hoje') { de = hi; ate = hi; } else if (P.quick === '7') { const t = new Date(hi + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - 6); de = t.toISOString().slice(0, 10); ate = hi; } else if (P.quick === 'all') { de = d[0]; ate = hi; }
de = de || d[0]; ate = ate || hi; if (de > ate) { const t = de; de = ate; ate = t; }
return {de, ate, lo: d[0], hi};
};
TC.mpClientes = () => {
const g = dash.data('entregas_cliente'), R = TC.mpRange();
if (g.status !== 'ok' || !R) return null;
const m = new Map();
g.data.forEach((r) => {
if ((TC.soHoje ? !TC.prevHoje(r) : (r.data < R.de || r.data > R.ate)) || (P.transp && r.transportadora !== P.transp) || TC.zerada(r)) return;
const la = +r.lat, lo = +r.lon; if (!r.lat || !r.lon || !isFinite(la) || !isFinite(lo)) return;
const c = m.get(r.codigo) || {codigo: r.codigo, cliente: r.cliente, cidade: r.cidade, uf: r.uf, lat: la, lon: lo, pend: 0, ent: 0, oc: 0, atr: 0, hoje: 0, fut: 0, rows: []};
if (!TC.isEnt(r)) { c.pend++; c[TC.pdCls(r)]++; } else { c.ent++; if (r.ocorrencia) c.oc++; }
c.rows.push(r); m.set(r.codigo, c);
});
return Array.from(m.values()).map((c) => Object.assign(c, {sit: c.atr ? 'atr' : c.hoje ? 'hoje' : c.fut ? 'fut' : c.oc ? 'oc' : 'ent'}));
};
TC.mpRedraw = () => ['mpIn', 'mpN', 'mapa', 'mpTransp'].forEach((n) => dash.draw(n));
TC.mpChips = () => document.querySelectorAll('.nx-chip[data-mp-per]').forEach((c) => c.classList.toggle('is-on', c.dataset.mpPer === P.quick));
document.querySelectorAll('.nx-chip[data-mp-per]').forEach((c) => { c.onclick = () => { P.quick = c.dataset.mpPer; P.de = P.ate = null; TC.mpChips(); TC.mpRedraw(); }; });
TC.mpChips();
document.querySelectorAll('.mp-sit').forEach((cb) => { cb.checked = P.sit[cb.value] !== false; cb.onchange = () => { P.sit[cb.value] = cb.checked; dash.draw('mapa'); }; });
})();
dash.draw('mpIn', (inp) => {
const R = TC.mpRange(); if (!R) return;
inp.min = R.lo; inp.max = R.hi;
if (document.activeElement !== inp) inp.value = R[inp.dataset.k];
inp.onchange = () => { if (!(inp.value && inp.validity.valid)) return; const cur = TC.mpRange(); TC.mp.de = cur.de; TC.mp.ate = cur.ate; TC.mp[inp.dataset.k] = inp.value; TC.mp.quick = ''; TC.mpChips(); TC.mpRedraw(); };
inp.onblur = () => { const r = TC.mpRange(); if (r) inp.value = r[inp.dataset.k]; };
});
dash.draw('mpTransp', (sel) => {
const g = dash.data('entregas_cliente'), R = TC.mpRange();
const ts = g.status === 'ok' && R ? Array.from(new Set(g.data.filter((r) => r.data >= R.de && r.data <= R.ate).map((r) => r.transportadora).filter(Boolean))).sort() : [];
sel.replaceChildren(new Option('Todas', ''), ...ts.map((t) => new Option(t, t)));
sel.value = TC.mp.transp && ts.includes(TC.mp.transp) ? TC.mp.transp : '';
sel.onchange = () => { TC.mp.transp = sel.value; dash.draw('mpN'); dash.draw('mapa'); };
});
dash.draw('mpN', (el) => { const cs = TC.mpClientes(); el.textContent = cs ? TC.fmt(cs.filter((c) => c.sit === el.dataset.k).length, 'int') : '—'; });
dash.draw('mapa', (box) => {
box.replaceChildren();
if (!TC.mpGeo) return;
const w = Math.max(280, box.clientWidth || 800), h = Math.round(Math.min(Math.max(w * 0.9, 360), 760));
const proj = d3.geoIdentity().reflectY(true).fitExtent([[12, 12], [w - 12, h - 12]], TC.mpGeo);
const path = d3.geoPath(proj);
const svg = d3.select(box).append('svg').attr('viewBox', [0, 0, w, h]).attr('height', h).attr('role', 'img').attr('aria-label', 'Mapa do Brasil com clientes entregues e pendentes');
const g = svg.append('g');
g.selectAll('path.uf').data(TC.mpGeo.features).join('path').attr('class', 'uf').attr('d', path).attr('stroke-width', 0.8);
const lbl = g.selectAll('text.uf-lbl').data(TC.mpGeo.features).join('text').attr('class', 'uf-lbl').attr('transform', (f) => 'translate(' + path.centroid(f) + ')').text((f) => f.properties.uf);
const cs = (TC.mpClientes() || []).filter((c) => TC.mp.sit[c.sit] !== false);
const ordem = {ent: 0, oc: 1, fut: 2, hoje: 3, atr: 4, pend: 4};
cs.sort((a, b) => ordem[a.sit] - ordem[b.sit]);
const cor = {pend: '#D92D20', atr: '#D92D20', hoje: '#1570EF', fut: '#98A2B3', oc: '#F79009', ent: '#2E9E57'};
const pts = g.selectAll('circle').data(cs).join('circle')
.attr('cx', (c) => proj(TC.mpMerc(c.lon, c.lat))[0]).attr('cy', (c) => proj(TC.mpMerc(c.lon, c.lat))[1])
.attr('fill', (c) => cor[c.sit]);
const tip = document.createElement('div'); tip.className = 'nx-mp-tip'; tip.hidden = true; box.append(tip);
const fdt = (s) => TC.fdt(s);
const show = (ev, c) => {
tip.replaceChildren();
const x = document.createElement('button'); x.className = 'x'; x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', 'Fechar'); x.onclick = () => { tip.hidden = true; };
const t = document.createElement('strong'); t.textContent = c.cliente;
const m1 = document.createElement('div'); m1.textContent = c.codigo + ' · ' + c.cidade + ' / ' + c.uf;
const m2 = document.createElement('div'); m2.textContent = c.ent + (c.ent === 1 ? ' entregue' : ' entregues') + (c.oc ? ' (' + c.oc + ' com ocorrência)' : '') + ' · ' + c.pend + (c.pend === 1 ? ' pendente' : ' pendentes') + (c.pend && c.atr != null ? ' (' + [c.hoje ? c.hoje + ' para hoje' : '', c.atr ? c.atr + (c.atr === 1 ? ' atrasada' : ' atrasadas') : '', c.fut ? c.fut + ' dias à frente' : ''].filter(Boolean).join(', ') + ')' : '');
const ul = document.createElement('ul');
c.rows.slice().sort((a, b) => (a.data < b.data ? 1 : -1)).slice(0, 5).forEach((r) => { const li = document.createElement('li'); li.textContent = fdt(r.data) + ' · ' + r.rota + ' · ' + r.situacao + (!TC.isEnt(r) && TC.alDe && TC.alDe(r.data, r.rota) ? ' · ⚠ alerta' : ''); ul.append(li); });
tip.append(x, t, m1, m2, ul); tip.hidden = false;
const rb = box.getBoundingClientRect();
let lx = ev.clientX - rb.left + 12, ly = ev.clientY - rb.top + 12;
lx = Math.min(lx, w - 290); ly = Math.min(ly, h - 160);
tip.style.left = Math.max(4, lx) + 'px'; tip.style.top = Math.max(4, ly) + 'px';
};
pts.on('click', (ev, c) => { ev.stopPropagation(); show(ev, c); });
const scaleMarks = (k) => { pts.attr('r', 4.2 / Math.sqrt(k)).attr('stroke-width', 1 / k); g.selectAll('path.uf').attr('stroke-width', 0.8 / k); lbl.style('font-size', (10 / k) + 'px').style('display', k > 5 ? 'none' : null); };
const zoom = d3.zoom().scaleExtent([1, 40]).translateExtent([[0, 0], [w, h]]).on('zoom', (ev) => { g.attr('transform', ev.transform); scaleMarks(ev.transform.k); TC.mp.z = {x: ev.transform.x, y: ev.transform.y, k: ev.transform.k, w}; });
svg.call(zoom).on('click', () => { tip.hidden = true; });
const z0 = TC.mp.z && TC.mp.z.w === w ? d3.zoomIdentity.translate(TC.mp.z.x, TC.mp.z.y).scale(TC.mp.z.k) : d3.zoomIdentity;
svg.call(zoom.transform, z0); scaleMarks(z0.k);
const zb = document.createElement('div'); zb.className = 'nx-mp-zoom';
[['+', 1.6, 'Aproximar'], ['−', 1 / 1.6, 'Afastar'], ['⟲', 0, 'Ver o Brasil inteiro']].forEach(([t, f, l]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-label', l); b.title = l; b.onclick = () => { if (f) svg.transition().duration(250).call(zoom.scaleBy, f); else svg.transition().duration(250).call(zoom.transform, d3.zoomIdentity); }; zb.append(b); });
box.append(zb);
});
