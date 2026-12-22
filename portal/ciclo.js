// Ciclo do pedido: importa a planilha de programação de expedição (Historico.xlsx, aba Planejamento — pode vir com senha)
// e cruza com o relatório do app (entregas_cliente): captado → programado (TMS) → expedido → rota iniciada no app → entregue.
(() => {
const W = window, TC = W.TC = W.TC || {};
const S = W.__nxCiclo = W.__nxCiclo || {de: '', ate: '', q: '', transp: '', etapa: '', sel: new Set(), tipo: 'app_nao_iniciado', obs: '', msg: '', imp: {st: '', msg: ''}};
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const use = (n) => (W.claude && W.claude.use ? W.claude.use(n).catch(() => null) : Promise.resolve(null));
const n = (s) => String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9]/g, '');
const rb = (s) => n(String(s == null ? '' : s).trim().replace(/-[A-Z0-9]{1,2}$/i, ''));
const addD = (iso, k) => { const a = iso.split('-').map(Number), d = new Date(a[0], a[1] - 1, a[2] + k); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const dd = (iso) => (iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '—');
TC.alTipos = TC.alTipos || {};
TC.alTipos.app_nao_iniciado = 'Motorista não iniciou a rota no app';
TC.alTipos.ag_veiculo = 'Rota programada aguardando veículo para carregar';

/* ---------- leitura do .xlsx com senha (criptografia padrão do Office, AES-128) ---------- */
const u16 = (b, o) => b[o] | (b[o + 1] << 8), u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16)) + b[o + 3] * 16777216;
function cfb(b) {
  const ss = 1 << u16(b, 30), mss = 1 << u16(b, 32), nFat = u32(b, 44), dirSt = u32(b, 48), cut = u32(b, 56), mfSt = u32(b, 60), difSt = u32(b, 68), nDif = u32(b, 72);
  const off = (s) => 512 + s * ss, fs = [];
  for (let i = 0; i < 109 && fs.length < nFat; i++) fs.push(u32(b, 76 + i * 4));
  let d = difSt; for (let k = 0; k < nDif && fs.length < nFat; k++) { const o = off(d), per = ss / 4 - 1; for (let j = 0; j < per && fs.length < nFat; j++) fs.push(u32(b, o + j * 4)); d = u32(b, o + per * 4); }
  const per = ss / 4, fat = new Uint32Array(fs.length * per); fs.forEach((s, i) => { const o = off(s); for (let j = 0; j < per; j++) fat[i * per + j] = u32(b, o + j * 4); });
  const chain = (s, F) => { const out = []; let g = 0; while (s < 0xFFFFFFFA && g++ < F.length + 1) { out.push(s); s = F[s]; } return out; };
  const rd = (s) => { const c = chain(s, fat), out = new Uint8Array(c.length * ss); c.forEach((x, i) => out.set(b.subarray(off(x), off(x) + ss), i * ss)); return out; };
  const dir = rd(dirSt), ents = [];
  for (let p = 0; p + 128 <= dir.length; p += 128) { const nl = u16(dir, p + 64); let nm = ''; for (let c = 0; c < nl / 2 - 1; c++) nm += String.fromCharCode(u16(dir, p + c * 2)); ents.push({nm, t: dir[p + 66], st: u32(dir, p + 116), sz: u32(dir, p + 120) + u32(dir, p + 124) * 4294967296}); }
  const mini = rd(ents[0].st), mfat = (() => { const c = chain(mfSt, fat), a = new Uint32Array(c.length * per); c.forEach((x, i) => { for (let j = 0; j < per; j++) a[i * per + j] = u32(b, off(x) + j * 4); }); return a; })();
  return (name) => {
    const e = ents.find((x) => x.t === 2 && x.nm === name); if (!e) return null;
    if (e.sz < cut) { const c = chain(e.st, mfat), out = new Uint8Array(c.length * mss); c.forEach((x, i) => out.set(mini.subarray(x * mss, (x + 1) * mss), i * mss)); return out.subarray(0, e.sz); }
    return rd(e.st).subarray(0, e.sz);
  };
}
function sha1(m) {
  const l = m.length, nb = ((l + 8) >> 6) + 1, w = new Uint32Array(nb * 16);
  for (let i = 0; i < l; i++) w[i >> 2] |= m[i] << (24 - (i & 3) * 8);
  w[l >> 2] |= 0x80 << (24 - (l & 3) * 8); w[nb * 16 - 1] = l * 8;
  let h0 = 0x67452301, h1 = 0xEFCDAB89, h2 = 0x98BADCFE, h3 = 0x10325476, h4 = 0xC3D2E1F0; const x = new Uint32Array(80);
  for (let bl = 0; bl < nb; bl++) {
    for (let t = 0; t < 16; t++) x[t] = w[bl * 16 + t];
    for (let t = 16; t < 80; t++) { const v = x[t - 3] ^ x[t - 8] ^ x[t - 14] ^ x[t - 16]; x[t] = (v << 1) | (v >>> 31); }
    let a = h0, b = h1, c = h2, d = h3, e = h4;
    for (let t = 0; t < 80; t++) {
      const f = t < 20 ? ((b & c) | (~b & d)) + 0x5A827999 : t < 40 ? (b ^ c ^ d) + 0x6ED9EBA1 : t < 60 ? ((b & c) | (b & d) | (c & d)) + 0x8F1BBCDC : (b ^ c ^ d) + 0xCA62C1D6;
      const tmp = (((a << 5) | (a >>> 27)) + f + e + x[t]) >>> 0; e = d; d = c; c = (b << 30) | (b >>> 2); b = a; a = tmp;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0; h4 = (h4 + e) >>> 0;
  }
  const out = new Uint8Array(20); [h0, h1, h2, h3, h4].forEach((h, i) => { out[i * 4] = h >>> 24; out[i * 4 + 1] = (h >>> 16) & 255; out[i * 4 + 2] = (h >>> 8) & 255; out[i * 4 + 3] = h & 255; }); return out;
}
const cat = (...a) => { const o = new Uint8Array(a.reduce((s, x) => s + x.length, 0)); let p = 0; a.forEach((x) => { o.set(x, p); p += x.length; }); return o; };
const le32 = (i) => new Uint8Array([i & 255, (i >>> 8) & 255, (i >>> 16) & 255, (i >>> 24) & 255]);
// AES (só decifrar, ECB)
const AES = (() => {
  const S = new Uint8Array(256), Si = new Uint8Array(256), T = [0, 1, 2, 3].map(() => new Uint32Array(256)), xt = (a) => ((a << 1) ^ (a & 0x80 ? 0x1b : 0)) & 255;
  const mul = (a, b) => { let r = 0; while (b) { if (b & 1) r ^= a; a = xt(a); b >>= 1; } return r; };
  let p = 1, q = 1;
  do { p = p ^ xt(p); q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 255; if (q & 0x80) q ^= 0x09; const s = q ^ ((q << 1 | q >> 7) & 255) ^ ((q << 2 | q >> 6) & 255) ^ ((q << 3 | q >> 5) & 255) ^ ((q << 4 | q >> 4) & 255) ^ 0x63; S[p] = s; } while (p !== 1);
  S[0] = 0x63; for (let i = 0; i < 256; i++) Si[S[i]] = i;
  for (let i = 0; i < 256; i++) { const s = Si[i], v = ((mul(s, 14) << 24) | (mul(s, 9) << 16) | (mul(s, 13) << 8) | mul(s, 11)) >>> 0; T[0][i] = v; T[1][i] = (v >>> 8) | (v << 24); T[2][i] = (v >>> 16) | (v << 16); T[3][i] = (v >>> 24) | (v << 8); }
  const imc = (w) => T[0][S[w >>> 24]] ^ T[1][S[(w >>> 16) & 255]] ^ T[2][S[(w >>> 8) & 255]] ^ T[3][S[w & 255]];
  return (key) => {
    const ek = new Uint32Array(44); for (let i = 0; i < 4; i++) ek[i] = ((key[4 * i] << 24) | (key[4 * i + 1] << 16) | (key[4 * i + 2] << 8) | key[4 * i + 3]) >>> 0;
    let rc = 1; for (let i = 4; i < 44; i++) { let t = ek[i - 1]; if (i % 4 === 0) { t = ((S[(t >>> 16) & 255] << 24) | (S[(t >>> 8) & 255] << 16) | (S[t & 255] << 8) | S[t >>> 24]) ^ (rc << 24); rc = xt(rc); } ek[i] = (ek[i - 4] ^ t) >>> 0; }
    const dk = new Uint32Array(44); for (let r = 0; r <= 10; r++) for (let j = 0; j < 4; j++) { const w = ek[(10 - r) * 4 + j]; dk[r * 4 + j] = (r === 0 || r === 10) ? w : imc(w) >>> 0; }
    return (b) => { // decifra em blocos de 16 bytes, no próprio buffer
      const [T0, T1, T2, T3] = T;
      for (let o = 0; o + 16 <= b.length; o += 16) {
        let s0 = ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) ^ dk[0], s1 = ((b[o + 4] << 24) | (b[o + 5] << 16) | (b[o + 6] << 8) | b[o + 7]) ^ dk[1];
        let s2 = ((b[o + 8] << 24) | (b[o + 9] << 16) | (b[o + 10] << 8) | b[o + 11]) ^ dk[2], s3 = ((b[o + 12] << 24) | (b[o + 13] << 16) | (b[o + 14] << 8) | b[o + 15]) ^ dk[3];
        for (let r = 1; r < 10; r++) {
          const k = r * 4;
          const t0 = T0[s0 >>> 24] ^ T1[(s3 >>> 16) & 255] ^ T2[(s2 >>> 8) & 255] ^ T3[s1 & 255] ^ dk[k];
          const t1 = T0[s1 >>> 24] ^ T1[(s0 >>> 16) & 255] ^ T2[(s3 >>> 8) & 255] ^ T3[s2 & 255] ^ dk[k + 1];
          const t2 = T0[s2 >>> 24] ^ T1[(s1 >>> 16) & 255] ^ T2[(s0 >>> 8) & 255] ^ T3[s3 & 255] ^ dk[k + 2];
          const t3 = T0[s3 >>> 24] ^ T1[(s2 >>> 16) & 255] ^ T2[(s1 >>> 8) & 255] ^ T3[s0 & 255] ^ dk[k + 3];
          s0 = t0; s1 = t1; s2 = t2; s3 = t3;
        }
        const f = (a, bb, c, d, k) => ((Si[a >>> 24] << 24) | (Si[(bb >>> 16) & 255] << 16) | (Si[(c >>> 8) & 255] << 8) | Si[d & 255]) ^ dk[40 + k];
        const r0 = f(s0, s3, s2, s1, 0), r1 = f(s1, s0, s3, s2, 1), r2 = f(s2, s1, s0, s3, 2), r3 = f(s3, s2, s1, s0, 3);
        [r0, r1, r2, r3].forEach((v, i) => { b[o + i * 4] = v >>> 24; b[o + i * 4 + 1] = (v >>> 16) & 255; b[o + i * 4 + 2] = (v >>> 8) & 255; b[o + i * 4 + 3] = v & 255; });
      }
      return b;
    };
  };
})();
TC.cicloDecifra = (buf, senha) => {
  const b = new Uint8Array(buf);
  if (!(b[0] === 0xD0 && b[1] === 0xCF)) return buf;
  const g = cfb(b), ei = g('EncryptionInfo'), ep = g('EncryptedPackage');
  if (!ei || !ep) return buf; // .xls comum
  if (u16(ei, 0) === 4 && u16(ei, 2) === 4) throw new Error('Essa planilha usa a criptografia "Agile" do Office. Abra no Excel e salve uma cópia sem senha para importar.');
  if (!senha) throw new Error('A planilha está protegida por senha. Digite a senha no campo ao lado.');
  const hl = u32(ei, 8), h = ei.subarray(12, 12 + hl), bits = u32(h, 16) || 128, v = ei.subarray(12 + hl);
  const salt = v.subarray(4, 20), evf = v.slice(20, 36), evh = v.slice(40, 72);
  const pw = new Uint8Array(senha.length * 2); for (let i = 0; i < senha.length; i++) { pw[i * 2] = senha.charCodeAt(i) & 255; pw[i * 2 + 1] = senha.charCodeAt(i) >> 8; }
  let H = sha1(cat(salt, pw)); const buf24 = new Uint8Array(24);
  for (let i = 0; i < 50000; i++) { buf24.set(le32(i), 0); buf24.set(H, 4); H = sha1(buf24); }
  const hf = sha1(cat(H, le32(0))), x1 = new Uint8Array(64).fill(0x36); for (let i = 0; i < 20; i++) x1[i] ^= hf[i];
  if (bits !== 128) throw new Error('Criptografia da planilha não suportada (' + bits + ' bits). Salve uma cópia sem senha para importar.');
  const dec = AES(sha1(x1).subarray(0, 16)), vf = dec(evf), vh = dec(evh).subarray(0, 20), ck = sha1(vf);
  if (!ck.every((x, i) => x === vh[i])) throw new Error('Senha incorreta.');
  const size = u32(ep, 0) + u32(ep, 4) * 4294967296, data = ep.slice(8, 8 + Math.floor((ep.length - 8) / 16) * 16);
  return dec(data).subarray(0, size).slice().buffer;
};

/* ---------- planilha → linhas ---------- */
const COLS = [['rota', 'rota'], ['sub_rota', 'subrota'], ['loja', 'loja'], ['descricao', 'descricao'], ['cidade', 'cidade'], ['uf', 'uf'], ['data_carga', 'datacarregamento'], ['hora_carga', 'horacarregamento'], ['transportadora', 'transportadoradistribuicao'], ['modal', 'modal'], ['motorista', 'motorista'], ['placa', 'placa'], ['data_entrega', 'dataentrega'], ['hora_entrega', 'horarioentrega'], ['volume', 'volume'], ['viagem_tms', 'viagemtms'], ['lib_tms', 'horarioliberacaotms'], ['data_encoste', 'dataencoste'], ['hora_encoste', 'horarioencoste'], ['data_saida', 'datasaida'], ['hora_saida', 'horariosaida'], ['obs', 'observacaoocorrencia'], ['expedicao', 'expedicao'], ['expedida', 'expedida'], ['nao_carregada', 'lojanaocarregadamotivo'], ['conc', 'conc']];
const hk = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\bde\b|\bdo\b|\bda\b|[^a-z0-9]/g, '');
const isoDe = (v) => {
  if (typeof v === 'number' && v > 20000) { const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 86400000); return d.toISOString().slice(0, 10); }
  const s = String(v || '').trim(); let m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s); if (m) return m[0];
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/.exec(s); if (m) return (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
  return '';
};
const hmDe = (v) => {
  if (typeof v === 'number') { const f = v % 1, mi = Math.round(f * 1440) % 1440; return String(Math.floor(mi / 60)).padStart(2, '0') + ':' + String(mi % 60).padStart(2, '0'); }
  const m = /(\d{1,2}):(\d\d)/.exec(String(v || '')); return m ? m[1].padStart(2, '0') + ':' + m[2] : '';
};
TC.cicloLinhas = (grid, desde) => {
  const hi = grid.findIndex((r) => r && r.some((c) => hk(c) === 'datacarregamento')); if (hi < 0) throw new Error('Não encontrei a coluna "Data carregamento". Confira se é a planilha de programação (aba Planejamento como primeira aba).');
  const head = grid[hi].map(hk), ix = {}; COLS.forEach(([k, h]) => { const i = head.indexOf(h); if (i >= 0) ix[k] = i; });
  ['rota', 'loja'].forEach((k) => { if (ix[k] == null) throw new Error('Não encontrei a coluna "' + k + '" na planilha.'); });
  const out = [];
  for (let i = hi + 1; i < grid.length; i++) {
    const r = grid[i]; if (!r || !String(r[ix.loja] || '').trim()) continue;
    const o = {}; COLS.forEach(([k]) => { const v = ix[k] == null ? '' : r[ix[k]]; o[k] = /^data_/.test(k) ? isoDe(v) : /^(hora_|lib_)/.test(k) ? hmDe(v) : k === 'viagem_tms' && typeof v === 'number' ? String(Math.round(v)) : String(v == null ? '' : v).trim(); });
    if (!o.data_carga || o.data_carga < desde) continue;
    out.push(o);
  }
  return out;
};
const csv = (rows) => { const k = COLS.map((c) => c[0]), q = (v) => { const s = String(v == null ? '' : v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }; return [k.join(',')].concat(rows.map((r) => k.map((x) => q(r[x])).join(','))).join('\n'); };

/* ---------- importação ---------- */
TC.cicloImportar = async (file, senha) => {
  const imp = (st, msg) => { S.imp = {st, msg}; dash.draw('cicloImp'); };
  try {
    imp('lendo', 'Lendo ' + file.name + '…');
    const assets = await use('assets'), db = await use('db');
    if (!assets || !db) throw new Error('Só quem pode atualizar os dados do portal consegue importar a programação.');
    let buf = await file.arrayBuffer();
    imp('lendo', 'Abrindo a planilha…'); await new Promise((r) => setTimeout(r, 30));
    buf = TC.cicloDecifra(buf, senha);
    imp('lendo', 'Lendo as linhas da programação…'); await new Promise((r) => setTimeout(r, 30));
    const grid = await W.nxXls.read(buf), desde = addD(TC.hojeISO(), -20), rows = TC.cicloLinhas(grid, desde);
    if (!rows.length) throw new Error('Nenhuma linha com data de carregamento a partir de ' + dd(desde) + '.');
    imp('lendo', 'Enviando ' + TC.fmt(rows.length, 'int') + ' pedidos…');
    const up = await assets.upload(new Blob([csv(rows)], {type: 'text/csv'}), {type: 'text/csv'});
    const ref = db.doc('datasets/programacao'), snap = await ref.get(), cur = snap.exists ? snap.data() : {}, at = new Date().toISOString();
    const ds = rows.map((r) => r.data_carga).sort();
    await ref.set({title: 'Programação de expedição', description: 'Pedidos da planilha de programação (Historico.xlsx, aba Planejamento) com carregamento nos últimos 20 dias e futuros.',
      source: {kind: 'file', url: '/_blob/' + up.id, name: 'programacao.csv', format: 'csv'}, updated: {at, by: 'Importado na aba Ciclo do pedido (' + file.name + ')'}, edit: {via: 'user', at},
      periodo: {de: ds[0], ate: ds[ds.length - 1], linhas: rows.length}, previousFile: {url: (cur.source && cur.source.url) || '', at: (cur.updated && cur.updated.at) || ''}});
    const velho = cur.previousFile && cur.previousFile.url;
    if (velho && /^\/_blob\/[0-9a-f]{32}$/.test(velho) && velho !== '/_blob/' + up.id) { try { await assets.delete(velho.slice(7)); } catch (e) { /* segue */ } }
    try { dash.refresh('programacao'); } catch (e) { /* segue */ }
    if (TC.log) TC.log('Programação importada', {detalhe: TC.fmt(rows.length, 'int') + ' pedidos, carregamento de ' + dd(ds[0]) + ' a ' + dd(ds[ds.length - 1]) + ' (' + file.name + ')'});
    imp('ok', 'Programação importada: ' + TC.fmt(rows.length, 'int') + ' pedidos com carregamento de ' + dd(ds[0]) + ' a ' + dd(ds[ds.length - 1]) + '.');
  } catch (e) {
    let m = (e && e.message) || String(e); if (e && (e.code === 'not_granted' || e.code === 'not_writer')) m = 'Só quem pode atualizar os dados do portal consegue importar a programação.';
    imp('erro', m);
  }
};

/* ---------- cruzamento com o app ---------- */
const INICIOU = /EmExecucao|Concluida|Baldeio/i;
const iniciou = (r) => (TC.isEnt && TC.isEnt(r)) || !!r.saida_cd || INICIOU.test(r.status_rota || '');
let IDX = null;
const indice = (E) => {
  if (IDX && IDX.E === E) return IDX;
  const porLoja = new Map(), porRota = new Map();
  E.forEach((r) => { const k = n(r.codigo); if (k) { let a = porLoja.get(k); if (!a) porLoja.set(k, a = []); a.push(r); } const kr = rb(r.rota) + '|' + r.data; let b = porRota.get(kr); if (!b) porRota.set(kr, b = []); b.push(r); });
  return (IDX = {E, porLoja, porRota});
};
const dif = (a, b) => Math.round((new Date(a + 'T12:00') - new Date(b + 'T12:00')) / 864e5);
let MOD = null;
TC.cicloModelo = () => {
  const P = dash.data('programacao'), G = dash.data('entregas_cliente');
  if (P.status !== 'ok' || G.status !== 'ok') return null;
  if (MOD && MOD.P === P.data && MOD.E === G.data) return MOD;
  const I = indice(G.data), hoje = TC.hojeISO(), agora = Date.now(), rotas = new Map();
  const peds = (P.data || []).map((p) => {
    const c = (I.porLoja.get(n(p.loja)) || []).filter((r) => { const d = dif(r.data, p.data_carga); return d >= -1 && d <= 3; });
    let m = null, best = 1e9; c.forEach((r) => { const sc = Math.abs(dif(r.data, p.data_carga)) + (rb(r.rota) === rb(p.rota) ? 0 : 10); if (sc < best) { best = sc; m = r; } });
    const k = p.data_carga + '|' + p.rota; let R = rotas.get(k);
    if (!R) rotas.set(k, R = {k, data: p.data_carga, rota: p.rota, hora: p.hora_carga, transportadora: p.transportadora, motorista: p.motorista, placa: p.placa, modal: p.modal, peds: [], app: [], st: {}});
    R.peds.push(p); if (m) R.app.push(m); if (!R.motorista && p.motorista) R.motorista = p.motorista; if (!R.placa && p.placa) R.placa = p.placa;
    const st = p.expedida || p.expedicao || ''; if (st) R.st[st] = (R.st[st] || 0) + 1;
    return {p, m, R};
  });
  rotas.forEach((R) => {
    if (!R.app.length) for (let d = -1; d <= 3; d++) { const a = I.porRota.get(rb(R.rota) + '|' + addD(R.data, d)); if (a) { R.app = a.slice(); break; } }
    R.iniciou = R.app.some(iniciou); R.noApp = R.app.length > 0;
    R.cancelada = R.peds.every((p) => /CANCELAD/i.test(p.expedida) || p.nao_carregada);
    R.expedida = R.peds.some((p) => p.expedida === 'EXPEDIDA' || p.data_saida);
    R.tms = R.peds.some((p) => p.viagem_tms || p.lib_tms);
    R.prevMs = R.hora ? new Date(R.data + 'T' + R.hora + ':00').getTime() : new Date(R.data + 'T23:59:00').getTime();
    R.atrasoMin = Math.round((agora - R.prevMs) / 60000);
    R.status = Object.entries(R.st).sort((a, b) => b[1] - a[1]).map((x) => x[0])[0] || '—';
  });
  peds.forEach((o) => {
    const {p, m, R} = o;
    o.tms = !!(p.viagem_tms || p.lib_tms); o.exp = p.expedida === 'EXPEDIDA' || !!p.data_saida || /tr[aâ]nsito/i.test(p.expedicao);
    o.ent = !!(m && TC.isEnt && TC.isEnt(m)); o.ini = o.ent || (m ? iniciou(m) : false) || R.iniciou;
    o.etapa = /CANCELAD/i.test(p.expedida) ? 'cancelada' : p.nao_carregada ? 'nao_carregada' : o.ent ? 'entregue' : o.ini ? 'em_rota'
      : (p.data_carga <= hoje || o.exp || p.data_encoste) ? 'aguardando' : o.tms ? 'programado' : 'captado';
  });
  return (MOD = {P: P.data, E: G.data, peds, rotas: Array.from(rotas.values())});
};
TC.cicloEtapas = [['captado', 'Captado', 'Na programação, ainda sem viagem liberada no TMS'], ['programado', 'Programado', 'Viagem liberada no TMS, carregamento em data futura'], ['aguardando', 'Aguardando início no app', 'Carregamento do dia ou já expedido, mas o motorista ainda não iniciou a rota no app'], ['em_rota', 'Em rota (app iniciado)', 'Rota iniciada no app do motorista'], ['entregue', 'Entregue', 'Entrega concluída no app'], ['nao_carregada', 'Não carregado', 'Loja não carregada (motivo na programação)'], ['cancelada', 'Rota cancelada', 'Rota cancelada na programação']];
const ETQ = Object.fromEntries(TC.cicloEtapas.map((x) => [x[0], x[1]]));
const filtra = (M) => {
  const de = S.de || addD(TC.hojeISO(), -1), ate = S.ate || addD(TC.hojeISO(), 1), q = S.q.trim().toUpperCase(), t = S.transp;
  const okR = (R) => R.data >= de && R.data <= ate && (!t || R.transportadora === t);
  const okQ = (o) => !q || [o.p.loja, o.p.descricao, o.p.rota, o.p.sub_rota, o.p.motorista, o.p.placa, o.p.cidade].join(' ').toUpperCase().includes(q) || n(o.p.loja).includes(n(q));
  const peds = M.peds.filter((o) => okR(o.R) && okQ(o)), ks = new Set(peds.map((o) => o.R.k));
  return {de, ate, peds, rotas: M.rotas.filter((R) => ks.has(R.k))};
};

/* ---------- desenhos ---------- */
dash.draw('cicloImp', (box) => {
  box.replaceChildren();
  const P = dash.data('programacao'), wrap = el('div', 'nx-ci-imp');
  const info = el('p', 'tc-sub');
  const doc = (W.__nxCicloDoc || {});
  if (P.status === 'ok' && P.data && P.data.length) { const ds = P.data.map((r) => r.data_carga).sort(); info.textContent = 'Programação carregada: ' + TC.fmt(P.data.length, 'int') + ' pedidos, carregamento de ' + dd(ds[0]) + ' a ' + dd(ds[ds.length - 1]) + (doc.at ? ' · importada em ' + new Date(doc.at).toLocaleString('pt-BR').slice(0, 17) : '') + '.'; }
  else info.textContent = P.status === 'ok' ? 'Nenhuma programação importada ainda.' : 'Carregando a programação…';
  wrap.append(info);
  if (S.pode !== false) {
    const f = el('input', 'nx-input'); f.type = 'file'; f.accept = '.xlsx,.xls'; f.setAttribute('aria-label', 'Planilha de programação (Historico.xlsx)'); f.id = 'ci-file';
    const sh = el('input', 'nx-input nx-ci-senha'); sh.type = 'password'; sh.placeholder = 'Senha da planilha (se tiver)'; sh.autocomplete = 'off'; sh.id = 'ci-senha'; sh.setAttribute('aria-label', 'Senha da planilha');
    const b = el('button', 'nx-btn', S.imp.st === 'lendo' ? 'Importando…' : 'Importar programação'); b.type = 'button'; b.disabled = S.imp.st === 'lendo';
    b.onclick = () => { const fl = f.files && f.files[0]; if (!fl) { S.imp = {st: 'erro', msg: 'Escolha a planilha Historico.xlsx.'}; dash.draw('cicloImp'); return; } TC.cicloImportar(fl, sh.value); };
    const lin = el('div', 'nx-ci-linha'); lin.append(el('b', '', 'Importar planilha de programação:'), f, sh, b); wrap.append(lin);
  }
  if (S.imp.msg) wrap.append(el('p', S.imp.st === 'erro' ? 'nx-al-err' : 'nx-ci-ok', S.imp.msg));
  const g = dash.data('entregas_cliente');
  if (g.status === 'ok') wrap.append(el('p', 'tc-note', 'Situação no app vem do último relatório do roteirizador' + (TC.ultAtual ? ' (enviado em ' + new Date(TC.ultAtual).toLocaleString('pt-BR').slice(0, 17) + ')' : '') + '. Para ver rotas iniciadas agora, atualize o relatório em Atualizar dados.'));
  box.append(wrap);
});
use('user').then((u) => (u ? (u.podeAtualizar ? u.podeAtualizar() : u.canEdit()) : null)).then((c) => { S.pode = c; dash.draw('cicloImp'); }).catch(() => {});
use('db').then((d) => { if (!d) return; d.doc('datasets/programacao').onSnapshot((s) => { const x = s.exists ? s.data() : null; W.__nxCicloDoc = x && x.updated ? x.updated : {}; const u = x && x.source ? x.source.url : ''; if (S.ultUrl !== undefined && u !== S.ultUrl) { try { dash.refresh('programacao'); } catch (e) { /* segue */ } } S.ultUrl = u; dash.draw('cicloImp'); }, () => {}); });

const redesenha = () => ['cicloFunil', 'cicloRotas', 'cicloPed'].forEach((x) => dash.draw(x));
dash.draw('cicloFil', (box) => {
  const M = TC.cicloModelo();
  if (!box.firstChild) {
    const lin = el('div', 'nx-ci-fil');
    const de = el('input', 'nx-input'); de.type = 'date'; de.id = 'ci-de'; const ate = el('input', 'nx-input'); ate.type = 'date'; ate.id = 'ci-ate';
    de.value = S.de || addD(TC.hojeISO(), -1); ate.value = S.ate || addD(TC.hojeISO(), 1);
    de.onchange = () => { S.de = de.value; redesenha(); }; ate.onchange = () => { S.ate = ate.value; redesenha(); };
    const tr = el('select', 'dash-select'); tr.id = 'ci-tr'; tr.onchange = () => { S.transp = tr.value; redesenha(); };
    const q = el('input', 'nx-input nx-ci-q'); q.type = 'search'; q.placeholder = 'Pesquisar loja (código ou nome), rota, motorista ou placa'; q.value = S.q; q.oninput = () => { S.q = q.value; redesenha(); };
    const L = (t, x) => { const l = el('label', '', t + ' '); l.append(x); return l; };
    lin.append(L('Carregamento de', de), L('até', ate), L('Transportadora', tr), q); box.append(lin);
  }
  const tr = box.querySelector('#ci-tr'); if (!M || !tr) return;
  const ts = Array.from(new Set(M.rotas.map((R) => R.transportadora).filter(Boolean))).sort(), key = ts.join('|');
  if (tr.dataset.k !== key) { tr.dataset.k = key; tr.replaceChildren(...[''].concat(ts).map((t) => { const o = el('option', '', t || 'Todas'); o.value = t; return o; })); tr.value = S.transp; }
});
dash.draw('cicloFunil', (box) => {
  box.replaceChildren(); const M = TC.cicloModelo(); if (!M) return;
  const F = filtra(M), N = F.peds.length, c = (f) => F.peds.filter(f).length;
  const etapas = [['Pedidos programados', N, 'no período, pela data de carregamento'], ['Viagem liberada no TMS', c((o) => o.tms || o.exp || o.ini), 'programação com viagem TMS'], ['Expedidos do CD', c((o) => o.exp || o.ini), 'saída registrada na programação'], ['Rota iniciada no app', c((o) => o.ini), 'motorista iniciou no app'], ['Entregues', c((o) => o.ent), 'concluídas no app']];
  const fun = el('div', 'nx-ci-funil');
  etapas.forEach(([t, v, s], i) => { const k = el('div', 'nx-ci-card'); k.append(el('span', 'nx-ci-n', (i + 1) + ''), el('b', '', TC.fmt(v, 'int')), el('span', 'nx-ci-t', t), el('span', 'nx-ci-p', N ? TC.fmt(Math.round(v / N * 1000) / 10, 'pct') + ' · ' + s : s)); fun.append(k); });
  const ini = F.rotas.filter((R) => R.iniciou).length, sem = F.rotas.filter((R) => !R.iniciou && !R.cancelada), venc = sem.filter((R) => R.atrasoMin > 0);
  const destaque = el('div', 'nx-ci-dest'); destaque.append(el('b', '', TC.fmt(sem.length, 'int')), el('span', '', ' rotas programadas ainda sem início no app (' + TC.fmt(venc.length, 'int') + ' já passaram do horário de carregamento) · ' + TC.fmt(ini, 'int') + ' de ' + TC.fmt(F.rotas.length, 'int') + ' rotas iniciadas'));
  const chips = el('div', 'nx-ci-chips'); chips.append(el('span', 'tc-sub', 'Etapa atual dos pedidos (clique para filtrar a lista): '));
  TC.cicloEtapas.forEach(([k, t, d]) => { const v = c((o) => o.etapa === k); if (!v && k !== S.etapa) return; const b = el('button', 'nx-ci-chip nx-ci-e-' + k + (S.etapa === k ? ' is-on' : ''), t + ' · ' + TC.fmt(v, 'int')); b.type = 'button'; b.title = d; b.onclick = () => { S.etapa = S.etapa === k ? '' : k; dash.draw('cicloFunil'); dash.draw('cicloPed'); }; chips.append(b); });
  box.append(fun, destaque, chips);
});
const hm = (min) => { const a = Math.abs(min), h = Math.floor(a / 60), m = a % 60; if (h >= 24) return Math.floor(h / 24) + 'd ' + (h % 24) + 'h'; return (h ? h + 'h' : '') + String(m).padStart(h ? 2 : 1, '0') + (h ? '' : ' min'); };
dash.draw('cicloRotas', (box) => {
  box.replaceChildren(); const M = TC.cicloModelo(); if (!M) { box.append(el('p', 'tc-sub', 'Carregando…')); return; }
  const F = filtra(M), L = F.rotas.filter((R) => !R.iniciou && !R.cancelada).sort((a, b) => a.prevMs - b.prevMs || String(a.rota).localeCompare(String(b.rota)));
  if (!L.length) { box.append(el('p', 'tc-empty', M.peds.length ? 'Todas as rotas programadas no período já foram iniciadas no app.' : 'Importe a planilha de programação para ver as rotas.')); return; }
  const pode = !!TC.alPode;
  S.sel.forEach((k) => { if (!L.some((R) => R.k === k)) S.sel.delete(k); });
  if (pode) {
    const bar = el('div', 'nx-ci-albar'), tp = el('select', 'dash-select');
    const tipos = Object.assign({app_nao_iniciado: TC.alTipos.app_nao_iniciado, ag_veiculo: TC.alTipos.ag_veiculo}, TC.alTipos);
    Object.entries(tipos).filter(([k]) => !['baixa_manual', 'normalizado'].includes(k)).forEach(([k, t]) => { const o = el('option', '', t); o.value = k; tp.append(o); }); tp.value = S.tipo; tp.onchange = () => { S.tipo = tp.value; };
    const ob = el('input', 'nx-input'); ob.placeholder = 'Observação (opcional)'; ob.maxLength = 200; ob.value = S.obs; ob.oninput = () => { S.obs = ob.value; };
    const go = el('button', 'nx-btn', 'Gerar alerta para ' + S.sel.size + (S.sel.size === 1 ? ' rota' : ' rotas')); go.type = 'button'; go.disabled = !S.sel.size || S.salvando;
    go.onclick = () => TC.cicloAlertar(L.filter((R) => S.sel.has(R.k)));
    const L2 = (t, x) => { const l = el('label', '', t + ' '); l.append(x); return l; };
    bar.append(L2('Motivo', tp), ob, go); box.append(bar);
    if (S.msg) box.append(el('p', /erro|não/i.test(S.msg) ? 'nx-al-err' : 'nx-ci-ok', S.msg));
  }
  const wrap = el('div', 'tc-tablewrap'), tb = el('table', 'tc-table nx-ci-tab'), th = el('tr');
  if (pode) { const c = el('input'); c.type = 'checkbox'; c.setAttribute('aria-label', 'Selecionar todas'); c.checked = L.every((R) => S.sel.has(R.k)); c.onchange = () => { L.forEach((R) => (c.checked ? S.sel.add(R.k) : S.sel.delete(R.k))); dash.draw('cicloRotas'); }; const h = el('th'); h.append(c); th.append(h); }
  ['Carregamento', 'Rota', 'Transportadora', 'Motorista · placa', 'Pedidos', 'Programação', 'Situação no app', 'Início', 'Alerta'].forEach((h) => th.append(el('th', '', h)));
  const thead = el('thead'); thead.append(th); const tbody = el('tbody');
  L.forEach((R) => {
    const tr = el('tr', R.atrasoMin > 60 ? 'nx-ci-atr' : '');
    if (pode) { const c = el('input'); c.type = 'checkbox'; c.checked = S.sel.has(R.k); c.setAttribute('aria-label', 'Selecionar rota ' + R.rota); c.onchange = () => { c.checked ? S.sel.add(R.k) : S.sel.delete(R.k); dash.draw('cicloRotas'); }; const td = el('td'); td.append(c); tr.append(td); }
    const al = TC.alDe ? TC.alDe(R.data, R.rota) : null;
    const lojas = R.peds.filter((p) => !p.nao_carregada).length;
    [dd(R.data) + (R.hora ? ' ' + R.hora : ''), R.rota, R.transportadora || '—', (R.motorista || '—') + (R.placa ? ' · ' + R.placa : ''), TC.fmt(lojas, 'int'), R.status, R.noApp ? 'No app, sem início (stand-by)' : 'Ainda não aparece no app',
      R.atrasoMin > 0 ? 'atrasado ' + hm(R.atrasoMin) : 'carrega em ' + hm(-R.atrasoMin), al ? (TC.alTipos[al.tipo] || al.tipo) : '—'].forEach((v, i) => tr.append(el('td', i === 7 && R.atrasoMin > 0 ? 'nx-pop-atr' : i === 8 && al ? 'nx-ci-al' : '', v)));
    tr.title = R.peds.map((p) => p.loja + ' ' + p.descricao).slice(0, 30).join('\n');
    tbody.append(tr);
  });
  tb.append(thead, tbody); wrap.append(tb); box.append(wrap);
});
TC.cicloAlertar = async (L) => {
  if (!L.length) return; S.salvando = true; S.msg = 'Gravando alertas…'; dash.draw('cicloRotas');
  try {
    const d = await use('db'); if (!d) throw new Error('sem banco');
    const u = await use('user'), por = u && u.id ? await u.id().catch(() => '') : '', agora = new Date().toISOString(), obs = S.obs.trim().slice(0, 200);
    for (const R of L) {
      const prev = TC.alDe ? TC.alDe(R.data, R.rota) : null;
      const body = {data: R.data, rota: R.rota, tipo: S.tipo, obs, em: prev && prev.em ? prev.em : agora, editado_em: agora, por: por || '', origem: 'ciclo', lojas: R.peds.map((p) => p.loja).slice(0, 200)};
      if (prev && prev.informados) body.informados = JSON.parse(JSON.stringify(prev.informados));
      await d.doc('alertas/' + TC.alId(R.data, R.rota)).set(body);
      if (TC.log) TC.log(prev ? 'Alerta editado' : 'Alerta registrado', {data: R.data, rota: R.rota, detalhe: (TC.alTipos[S.tipo] || S.tipo) + ' · Ciclo do pedido (' + R.peds.length + ' pedidos)' + (obs ? ' · ' + obs : '')});
    }
    S.msg = 'Alerta registrado para ' + L.length + (L.length === 1 ? ' rota.' : ' rotas.'); S.sel.clear();
  } catch (e) { S.msg = 'Erro ao gravar os alertas. Tente de novo.'; }
  S.salvando = false; dash.draw('cicloRotas');
};
if (TC.alRedraw && !TC.alRedraw.__ci) { const f = TC.alRedraw; TC.alRedraw = function () { f.apply(this, arguments); dash.draw('cicloRotas'); }; TC.alRedraw.__ci = 1; }

dash.draw('cicloPed', (box) => {
  box.replaceChildren(); const M = TC.cicloModelo(); if (!M) return;
  const F = filtra(M), L = F.peds.filter((o) => !S.etapa || o.etapa === S.etapa).sort((a, b) => (a.p.data_carga < b.p.data_carga ? -1 : a.p.data_carga > b.p.data_carga ? 1 : String(a.p.rota).localeCompare(String(b.p.rota)) || String(a.p.loja).localeCompare(String(b.p.loja))));
  box.append(el('p', 'tc-sub', TC.fmt(L.length, 'int') + ' pedidos' + (S.etapa ? ' na etapa "' + ETQ[S.etapa] + '"' : '') + '. Passos: Captado → Programado (TMS) → Expedido → Rota iniciada no app → Entregue.'));
  const wrap = el('div', 'tc-tablewrap nx-pop-tab'), tb = el('table', 'tc-table nx-ci-tab'), th = el('tr');
  ['Cód. loja', 'Loja', 'Cidade/UF', 'Rota', 'Transportadora', 'Carregamento', 'Entrega planejada', 'Etapa atual', 'Ciclo', 'Observação'].forEach((h) => th.append(el('th', '', h)));
  const thead = el('thead'); thead.append(th); const tbody = el('tbody');
  L.slice(0, 400).forEach((o) => {
    const p = o.p, tr = el('tr');
    [p.loja, p.descricao, (p.cidade || '') + (p.uf ? '/' + p.uf : ''), p.rota, p.transportadora || '—', dd(p.data_carga) + (p.hora_carga ? ' ' + p.hora_carga : ''), dd(p.data_entrega) + (p.hora_entrega ? ' ' + p.hora_entrega : '')].forEach((v) => tr.append(el('td', '', v || '—')));
    const te = el('td'); te.append(el('span', 'nx-ci-chip nx-ci-e-' + o.etapa, ETQ[o.etapa])); tr.append(te);
    const tc = el('td', 'nx-ci-dots'); [['Captado', true], ['Programado no TMS', o.tms || o.exp || o.ini], ['Expedido', o.exp || o.ini], ['Iniciado no app', o.ini], ['Entregue', o.ent]].forEach(([t, ok]) => { const i = el('i', ok ? 'is-ok' : ''); i.title = t + (ok ? ': sim' : ': não'); tc.append(i); }); tr.append(tc);
    tr.append(el('td', '', [p.nao_carregada, p.obs, p.expedida && p.expedida !== 'EXPEDIDA' ? p.expedida : ''].filter(Boolean).join(' · ') || '—'));
    tbody.append(tr);
  });
  if (L.length > 400) { const tr = el('tr'), td = el('td', 'tc-empty', 'Mostrando 400 de ' + TC.fmt(L.length, 'int') + '. Use a pesquisa ou os filtros.'); td.colSpan = 10; tr.append(td); tbody.append(tr); }
  if (!L.length) { const tr = el('tr'), td = el('td', 'tc-empty', M.peds.length ? 'Nenhum pedido com esses filtros.' : 'Importe a planilha de programação.'); td.colSpan = 10; tr.append(td); tbody.append(tr); }
  tb.append(thead, tbody); wrap.append(tb); box.append(wrap);
});

/* ---------- 4.1 Consulta cliente e 4.2 Consulta carga: situação na programação (antes da expedição) ---------- */
const sitApp = (R) => (R.iniciou ? 'Rota iniciada no app' : R.noApp ? 'No app, sem início (stand-by)' : 'Ainda não aparece no app');
const detalhe = (p) => [p.viagem_tms ? 'Viagem TMS ' + p.viagem_tms + (p.lib_tms ? ' liberada ' + p.lib_tms : '') : 'Sem viagem no TMS', p.data_encoste ? 'Encoste ' + dd(p.data_encoste) + (p.hora_encoste ? ' ' + p.hora_encoste : '') : '', p.data_saida ? 'Saída ' + dd(p.data_saida) + (p.hora_saida ? ' ' + p.hora_saida : '') : '', p.expedicao ? 'Expedição: ' + p.expedicao : '', p.expedida && p.expedida !== 'EXPEDIDA' ? p.expedida : '', p.nao_carregada ? 'Não carregada: ' + p.nao_carregada : '', p.obs].filter(Boolean).join(' · ');
const dots = (o) => { const tc = el('td', 'nx-ci-dots'); [['Captado', true], ['Programado no TMS', o.tms || o.exp || o.ini], ['Expedido', o.exp || o.ini], ['Iniciado no app', o.ini], ['Entregue', o.ent]].forEach(([t, ok]) => { const i = el('i', ok ? 'is-ok' : ''); i.title = t + (ok ? ': sim' : ': não'); tc.append(i); }); return tc; };
const ordem = (a, b) => (a.p.data_carga < b.p.data_carga ? 1 : a.p.data_carga > b.p.data_carga ? -1 : String(a.p.rota).localeCompare(String(b.p.rota)));
const caixa = (box, titulo, L, porRota) => {
  box.append(el('h3', '', titulo));
  box.append(el('p', 'tc-note', 'Da planilha de programação importada em 1.10 Ciclo do pedido, cruzada com o app do motorista. Passos: Captado → Programado (TMS) → Expedido → Rota iniciada no app → Entregue.'));
  const t = el('table', 'tc-table nx-ci-tab'), hr = el('tr');
  ['Carregamento', 'Rota', 'Loja', 'Entrega planejada', 'Transportadora · motorista', 'Etapa atual', 'Ciclo', 'Situação na programação', 'App do motorista'].forEach((h) => hr.append(el('th', '', h)));
  const th = el('thead'); th.append(hr); const tb = el('tbody');
  let ult = '';
  L.forEach((o) => {
    const p = o.p, R = o.R;
    if (porRota && R.k !== ult) { ult = R.k; const tr = el('tr', 'nx-ci-grp'), td = el('td', '', 'Rota ' + R.rota + ' · carregamento ' + dd(R.data) + (R.hora ? ' ' + R.hora : '') + ' · ' + (R.transportadora || '—') + ' · ' + (R.motorista || 'sem motorista') + (R.placa ? ' · ' + R.placa : '') + ' · ' + R.peds.length + ' pedidos · ' + sitApp(R)); td.colSpan = 9; tr.append(td); tb.append(tr); }
    const tr = el('tr');
    [dd(p.data_carga) + (p.hora_carga ? ' ' + p.hora_carga : ''), p.rota, p.loja + ' · ' + (p.descricao || ''), dd(p.data_entrega) + (p.hora_entrega ? ' ' + p.hora_entrega : ''), (p.transportadora || '—') + (p.motorista ? ' · ' + p.motorista : '') + (p.placa ? ' · ' + p.placa : '')].forEach((v) => tr.append(el('td', '', v)));
    const te = el('td'); te.append(el('span', 'nx-ci-chip nx-ci-e-' + o.etapa, ETQ[o.etapa])); tr.append(te, dots(o));
    tr.append(el('td', 'nx-ci-det', detalhe(p)), el('td', '', sitApp(R)));
    tb.append(tr);
  });
  t.append(th, tb); const w = el('div', 'tc-tablewrap'); w.append(t); box.append(w);
};
const valor = (id) => { const i = document.getElementById(id); return i ? String(i.value || '').trim() : ''; };
TC.ciBuscaCli = (v) => { const M = TC.cicloModelo(); if (!M || v.length < 3) return []; const c = n(v.split(' — ')[0]), q = v.toUpperCase(); return M.peds.filter((o) => n(o.p.loja) === c || (c.length >= 4 && n(o.p.loja).includes(c)) || (q.length >= 4 && String(o.p.descricao).toUpperCase().includes(q))).sort(ordem); };
TC.ciBuscaCg = (v) => {
  const M = TC.cicloModelo(); if (!M || v.length < 3) return [];
  const [rp, dp] = v.split(' — '), r = n(rp), q = v.toUpperCase();
  let data = ''; if (dp && /^\d\d\/\d\d\/\d{4}/.test(dp.trim())) { const x = dp.trim().slice(0, 10).split('/'); data = x[2] + '-' + x[1] + '-' + x[0]; }
  let L = M.peds.filter((o) => rb(o.p.rota) === rb(rp) || n(o.p.rota) === r || n(o.p.sub_rota) === r || n(o.p.placa) === r || (q.length >= 4 && String(o.p.motorista).toUpperCase().includes(q)));
  if (data) { const near = L.filter((o) => Math.abs(dif(o.p.data_carga, data)) <= 1); if (near.length) L = near; }
  const ks = Array.from(new Set(L.sort(ordem).map((o) => o.R.k))).slice(0, 6);
  return L.filter((o) => ks.includes(o.R.k)).sort((a, b) => ordem(a, b) || String(a.p.loja).localeCompare(String(b.p.loja)));
};
dash.draw('ciCli', (box) => {
  box.replaceChildren(); const L = TC.ciBuscaCli(valor('nx-cli-input'));
  if (L.length) caixa(box, 'Programação de expedição (status antes e depois da saída da rota)', L.slice(0, 40), false);
});
dash.draw('ciCg', (box) => {
  box.replaceChildren(); const L = TC.ciBuscaCg(valor('nx-cg-input'));
  if (L.length) caixa(box, 'Programação de expedição da carga (status antes e depois da saída)', L.slice(0, 300), true);
});
const liga = (id, draw, aviso, fn) => document.querySelectorAll('#' + id).forEach((i) => {
  const f = () => { dash.draw(draw); setTimeout(() => { if (fn(valor(id)).length) document.querySelectorAll('#' + aviso).forEach((e) => { e.hidden = true; }); }, 0); };
  i.addEventListener('input', f); i.addEventListener('change', f); i.addEventListener('keydown', (e) => { if (e.key === 'Enter') f(); });
});
liga('nx-cli-input', 'ciCli', 'cli-nao-achado', TC.ciBuscaCli); liga('nx-cg-input', 'ciCg', 'cg-nao-achado', TC.ciBuscaCg);
if (TC.njPorAlerta) { TC.njPorAlerta.app_nao_iniciado = {motivo: 'MOTORISTA NÃO INICIOU A ROTA NO APP', resp: 'NEXXA', area: 'Transporte'}; TC.njPorAlerta.ag_veiculo = {motivo: 'AGUARDANDO VEÍCULO PARA CARREGAMENTO', resp: 'NEXXA', area: 'Transporte'}; }
})();
