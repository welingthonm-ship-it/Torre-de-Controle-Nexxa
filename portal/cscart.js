// 5.1 Alertas do Customer por carteira: quem tem carteira no perfil (config/perfis → perfis.<p>.carteira, chaves de rede)
// vê e avisa só os clientes das suas redes. Redes que não estão em nenhuma carteira ficam com todas as carteiras.
// Perfis sem carteira (Customer, CS ampliado, Monitoramento…) e quem edita o portal continuam vendo tudo.
(() => {
const W = window;
const chave = (t) => (TC.logoChave ? TC.logoChave(t) : String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, ''));
TC.csPerfilAtual = () => {
  const A = TC.ac; if (!A || A.editor) return null;
  return A.login || (W.NX_AUTH && W.NX_AUTH.perfil) || (TC.acPerfilDe ? TC.acPerfilDe(A.eu) : null);
};
// redes de cada carteira e redes que estão em alguma
const carteiras = () => {
  const ps = (TC.acCfg ? TC.acCfg().perfis : {}) || {}, m = new Map(), todas = new Set();
  Object.entries(ps).forEach(([k, p]) => { if (Array.isArray(p.carteira)) { const s = new Set(p.carteira.map(chave)); m.set(k, s); s.forEach((x) => todas.add(x)); } });
  return {m, todas};
};
// o filtro do perfil atual, ou null quando vê tudo
TC.csFiltroCarteira = () => {
  const p = TC.csPerfilAtual(); if (!p) return null;
  const {m, todas} = carteiras(); const minha = m.get(p); if (!minha) return null;
  return (r) => { const k = chave(r.grupo); return minha.has(k) || !todas.has(k); };
};
if (!TC.__csDadosBase) TC.__csDadosBase = TC.csDados;
// Alertas de atraso só vão para o Customer nos pedidos cuja previsão passa do fim da janela do cliente.
// Previsão dentro da janela: o cliente não precisa ser avisado (o alerta segue valendo no monitoramento).
TC.csSemAtraso = {recusa: 1, ausente: 1, pedido_errado: 1, pedido_errado_cli: 1, corte: 1, captacao: 1, baixa_manual: 1};
TC.csForaJanela = (r) => {
  const fim = String(r.janela || '').split('–')[1];
  if (!/^\d\d:\d\d$/.test(fim || '')) return true;
  const p = TC.prevAtual ? TC.prevAtual(r) : null; if (!p || !p.dt) return true;
  const dia = (TC.alvoData && TC.alvoData(r)) || r.data;
  return String(p.dt).slice(0, 16) > dia + ' ' + fim;
};
TC.csDados = () => {
  const D0 = TC.__csDadosBase(), f = TC.csFiltroCarteira();
  const D = {ok: D0.ok, lista: D0.lista.map((x) => {
    if (TC.csSemAtraso[x.a.tipo]) return x;
    const peds = x.peds.filter(TC.csForaJanela), informar = peds.filter((p) => !TC.csInf(x.a, p.id)).length;
    return {a: x.a, peds, informar, informados: peds.length - informar};
  }).filter((x) => x.peds.length || !D0.lista.find((y) => y.a === x.a).peds.length)};
  if (!f) return D;
  const lista = D.lista.map((x) => {
    const peds = x.peds.filter(f), informar = peds.filter((p) => !TC.csInf(x.a, p.id)).length;
    return {a: x.a, peds, informar, informados: peds.length - informar};
  }).filter((x) => x.peds.length);
  return {ok: D.ok, lista};
};
dash.draw('csCart', (e) => {
  const p = TC.csPerfilAtual(), ps = (TC.acCfg ? TC.acCfg().perfis : {}) || {}, pf = p && ps[p];
  if (!pf || !Array.isArray(pf.carteira)) { e.textContent = ''; return; }
  const nomes = pf.carteira_nomes || pf.carteira;
  e.textContent = 'Sua carteira: ' + nomes.join(', ') + '. Aparecem aqui só os alertas dos clientes dessas redes (e de redes ainda sem responsável).';
});
// perfis carregam depois: redesenha quando a configuração chegar
if (W.__nxCsCartT) clearInterval(W.__nxCsCartT);
let ult = '';
W.__nxCsCartT = setInterval(() => { const k = String(TC.csPerfilAtual()) + '|' + (TC.ac && TC.ac.pronto); if (k !== ult) { ult = k; ['csCart', 'csTab', 'csN', 'csList'].forEach((n) => dash.draw(n)); } }, 1500);
})();
