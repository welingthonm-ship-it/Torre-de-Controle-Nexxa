/*
 * Portal de Ciclo de Pedido — versão web (Vercel).
 * Implementa o que a página usa do Claude (claude.use('db' | 'mcp' | 'user' | 'downloads')) com o Supabase da Torre:
 *   - leitura aberta, sem login; para importar ou excluir arquivos, entra com o usuário e senha da Torre (public.acessos);
 *   - arquivos importados em public.ciclo_docs (mesmos caminhos do banco do artifact);
 *   - leitura da Torre pela função public.ciclo_torre(de, ate).
 */
(() => {
  'use strict';
  const CFG = (window.NX_CONFIG || {}).supabase || {};
  const client = window.supabase.createClient(CFG.url, CFG.anonKey, { auth: { persistSession: true } });
  const AUTH = { uid: '', usuario: '' };

  /* ---------- login ---------- */
  const css = document.createElement('style');
  css.textContent = '.cw-login{position:fixed;inset:0;z-index:100;background:#F4F7F5;display:grid;place-items:center;padding:16px;font:15px/1.5 Inter,system-ui,sans-serif}' +
    '.cw-login form{width:min(380px,100%);background:#fff;border:1px solid #E1E9E3;border-top:4px solid #2E8B4A;border-radius:10px;padding:28px 26px;display:flex;flex-direction:column;gap:12px;box-shadow:0 6px 20px rgba(16,40,24,.08)}' +
    '.cw-login img{height:38px;width:auto;align-self:flex-start}.cw-login h2{margin:6px 0 0;color:#0B3B22;font-size:22px}.cw-login p{margin:0;font-size:13px;color:#5B6B61}' +
    '.cw-login label{display:flex;flex-direction:column;gap:4px;font-size:13px;color:#5B6B61}.cw-login input{min-height:44px;padding:0 12px;border:1px solid #E1E9E3;border-radius:10px;font-size:16px}' +
    '.cw-login button{min-height:44px;border:0;border-radius:6px;background:#2E8B4A;color:#fff;font-size:15px;cursor:pointer}.cw-login .er{color:#C8382D;min-height:1.2em}' +
    '.cw-user{position:fixed;right:12px;bottom:12px;z-index:50;background:#fff;border:1px solid #E1E9E3;border-radius:999px;padding:6px 8px 6px 14px;font:13px Inter,system-ui,sans-serif;color:#5B6B61;display:flex;gap:10px;align-items:center;box-shadow:0 2px 8px rgba(0,0,0,.08)}' +
    '.cw-user b{color:#0B3B22}.cw-user button{border:1px solid #E1E9E3;background:#fff;border-radius:999px;padding:4px 12px;cursor:pointer;font:inherit}';
  document.head.appendChild(css);

  const telaLogin = (aviso) => new Promise((ok, nao) => {
    const w = document.createElement('div'); w.className = 'cw-login';
    w.innerHTML = '<form autocomplete="on"><img alt="Nexxa" src="/site/logo-nexxa.png" onerror="this.remove()"><h2>Ciclo de Pedido</h2>' +
      '<p>Entre com o seu usuário e senha da Torre de Controle.</p>' +
      '<label>Usuário<input name="u" autocomplete="username" required></label>' +
      '<label>Senha<input name="s" type="password" autocomplete="current-password" required></label>' +
      '<p class="er" role="alert"></p><button type="submit">Entrar</button><button type="button" class="vt" style="background:#fff;color:#0B3B22;border:1px solid #E1E9E3">Voltar sem entrar</button></form>';
    const f = w.querySelector('form'), m = w.querySelector('.er'); m.textContent = aviso || '';
    w.querySelector('.vt').onclick = () => { w.remove(); nao(); };
    f.onsubmit = async (e) => {
      e.preventDefault(); m.textContent = 'Entrando…';
      const u = f.u.value.trim(), email = u.includes('@') ? u : u + '@' + (CFG.dominio || 'torre-nexxa.com');
      const { error } = await client.auth.signInWithPassword({ email, password: f.s.value });
      if (error) { m.textContent = 'Usuário ou senha incorretos.'; return; }
      w.remove(); ok();
    };
    (document.body ? Promise.resolve() : new Promise((r) => addEventListener('DOMContentLoaded', r))).then(() => { document.body.appendChild(w); f.u.focus(); });
  });

  // sem login: só leitura. Quem entra com o usuário da Torre pode importar e excluir arquivos
  const barra = () => {
    const b = document.createElement('div'); b.className = 'cw-user';
    if (AUTH.uid) { b.innerHTML = '<span>Entrou como <b></b></span><button type="button">Sair</button>'; b.querySelector('b').textContent = AUTH.usuario;
      b.querySelector('button').onclick = async () => { try { await client.auth.signOut(); } finally { location.reload(); } }; }
    else { b.innerHTML = '<span>Sem login</span><button type="button">Entrar</button>';
      b.querySelector('button').onclick = async () => { let aviso = ''; for (;;) { try { await telaLogin(aviso); } catch (e) { return; } if (await confere()) { location.reload(); return; } aviso = 'Este usuário não tem acesso à Torre.'; } }; }
    (document.body ? Promise.resolve() : new Promise((r) => addEventListener('DOMContentLoaded', r))).then(() => document.body.appendChild(b));
  };
  const confere = async () => {
    const { data: { session } } = await client.auth.getSession(); if (!session) return false;
    const { data } = await client.from('acessos').select('usuario').eq('user_id', session.user.id).maybeSingle();
    if (data) { AUTH.uid = session.user.id; AUTH.usuario = data.usuario; return true; }
    await client.auth.signOut(); return false;
  };
  const pronto = (async () => { try { await confere(); } catch (e) {} barra(); })();

  /* ---------- banco: public.ciclo_docs ---------- */
  const snap = (path, v) => ({ id: path.split('/').pop(), exists: v !== undefined && v !== null, data: () => (v == null ? undefined : JSON.parse(JSON.stringify(v))) });
  const ouvintes = new Set();
  const avisa = () => ouvintes.forEach((f) => f());
  const lista = async (pre) => {
    const out = []; let de = 0;
    for (;;) {
      const { data, error } = await client.from('ciclo_docs').select('path,data').like('path', pre + '%').order('path').range(de, de + 999);
      if (error) throw error; out.push(...data); if (data.length < 1000) break; de += 1000;
    }
    return out;
  };
  const db = {
    doc: (path) => ({
      id: path.split('/').pop(), path,
      get: async () => { const { data, error } = await client.from('ciclo_docs').select('data').eq('path', path).maybeSingle(); if (error) throw error; return snap(path, data && data.data); },
      set: async (v) => { const { error } = await client.from('ciclo_docs').upsert({ path, data: v, updated_at: new Date().toISOString() }); if (error) { const e = new Error(error.message); e.code = 'not_granted'; throw e; } if (path.startsWith('importacoes/')) avisa(); },
      delete: async () => { if (!AUTH.uid) { try { await telaLogin('Para excluir, entre com o usuário e senha da Torre.'); } catch (e) { const er = new Error('cancelado'); er.code = 'declined'; throw er; } if (await confere()) location.reload(); return; }
        const { error } = await client.from('ciclo_docs').delete().eq('path', path); if (error) throw error; if (path.startsWith('importacoes/')) avisa(); }
    }),
    collection: (nome) => ({
      onSnapshot: (cb, err) => {
        let vivo = true;
        const ler = async () => {
          try {
            const rows = (await lista(nome + '/')).filter((r) => r.path.split('/').length === 2);
            if (vivo) cb({ docs: rows.map((r) => snap(r.path, r.data)), size: rows.length, empty: !rows.length });
          } catch (e) { if (vivo && err) err(e); }
        };
        ler(); ouvintes.add(ler); const t = setInterval(ler, 120000);
        return () => { vivo = false; ouvintes.delete(ler); clearInterval(t); };
      }
    })
  };

  /* ---------- Torre: public.ciclo_torre ---------- */
  const vigias = new Set();
  const mcp = {
    watchTool: (server, tool, args, cb, opt) => {
      if (/path like 'logos\/%'/.test(String(args && args.query || ''))) { // logos e nomes das redes cadastrados na Torre
        let vivo = true; client.rpc('ciclo_logos').then(({ data, error }) => { if (vivo) cb(error ? { type: 'error', error: { code: 'unavailable' } } : { type: 'data', result: { payload: [{ p: data }] } }); });
        return () => { vivo = false; };
      }
      const m = String(args && args.query || '').match(/date '(\d{4}-\d\d-\d\d)' and date '(\d{4}-\d\d-\d\d)'/);
      if (!m) { setTimeout(() => cb({ type: 'error', error: { code: 'unsupported' } })); return () => {}; }
      let vivo = true;
      const busca = async () => {
        const { data, error } = await client.rpc(AUTH.uid ? 'ciclo_torre_login' : 'ciclo_torre', { p_de: m[1], p_ate: m[2] });
        if (!vivo) return;
        if (error) cb({ type: 'error', error: { code: /acesso|permission|JWT/i.test(error.message) ? 'denied' : 'unavailable', message: error.message } });
        else cb({ type: 'data', result: { payload: [{ p: data }] } });
      };
      busca(); vigias.add(busca); const t = setInterval(busca, (opt && opt.refetchInterval) || 300000);
      return () => { vivo = false; vigias.delete(busca); clearInterval(t); };
    },
    invalidate: async () => { vigias.forEach((f) => f()); }
  };

  /* ---------- usuário e downloads ---------- */
  const user = {
    id: async () => AUTH.uid || null,
    me: async () => ({ id: AUTH.uid, name: AUTH.usuario }),
    can: async () => true, // importar e atualizar: aberto a qualquer visitante (excluir pede login)
    profiles: async (ids) => Object.fromEntries((ids || []).filter((i) => i === AUTH.uid).map((i) => [i, { id: i, name: AUTH.usuario }]))
  };
  const downloads = {
    save: async ({ filename, data }) => {
      const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
      const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }
  };

  /* alertas da Torre (public.docs, 'alertas/…'): só quem entrou com login da Torre grava; só apaga o que o Ciclo criou */
  window.cicloTorre = {
    put: async (path, body) => { if (!AUTH.uid) throw new Error('sem login'); if (!/^alertas\/[^/]+$/.test(path)) throw new Error('caminho inválido');
      const { error } = await client.from('docs').upsert({ path, data: body, updated_at: new Date().toISOString() }); if (error) throw error; },
    del: async (path) => { if (!AUTH.uid) throw new Error('sem login'); if (!/^alertas\/[^/]+$/.test(path)) throw new Error('caminho inválido');
      const { error } = await client.from('docs').delete().eq('path', path).eq('data->>origem', 'ciclo'); if (error) throw error; }
  };

  const mods = { db, mcp, user, downloads };
  window.claude = { use: async (n) => { await pronto; if (!(n in mods)) throw new Error('indisponível: ' + n); return mods[n]; } };
})();
