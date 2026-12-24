-- Portal de Ciclo de Pedido (/ciclo-pedido/) — banco no Supabase.
-- Rodar uma vez no SQL Editor, depois do setup.sql. Não contém senhas nem dados.
--
-- 1) As planilhas importadas (grade fixa, captação, Histórico, separação) ficam em public.ciclo_docs,
--    no mesmo formato do banco do artifact: 'importacoes/<id>' (dados do arquivo) e 'partes/<id>-<n>' (conteúdo).
--    Tabela própria, fora do realtime, para não pesar no carregamento da Torre.
-- 2) A leitura da Torre (entregas, rotas e reprogramações) é feita pela função public.ciclo_torre,
--    que só responde a quem tem login na Torre (public.tem_acesso()).

create table if not exists public.ciclo_docs (
  path        text primary key,
  data        jsonb not null,
  updated_at  timestamptz not null default now(),
  updated_by  uuid default auth.uid()
);
alter table public.ciclo_docs enable row level security;

drop policy if exists "ciclo ler" on public.ciclo_docs;
create policy "ciclo ler" on public.ciclo_docs for select to authenticated using (public.tem_acesso());
-- Importar e excluir arquivos: qualquer login com acesso à Torre
drop policy if exists "ciclo gravar" on public.ciclo_docs;
create policy "ciclo gravar" on public.ciclo_docs for all to authenticated
  using (public.tem_acesso()) with check (public.tem_acesso());
grant select, insert, update, delete on public.ciclo_docs to authenticated;

create or replace function public.ciclo_torre(p_de date, p_ate date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.tem_acesso() then raise exception 'sem acesso à Torre'; end if;
  if p_ate < p_de or p_ate - p_de > 10 then raise exception 'período inválido'; end if;
  return jsonb_build_object(
    'e', (select jsonb_agg(jsonb_build_array(data, rota, codigo, cliente, situacao, chegada, prevista, repo) order by data, rota, k)
          from gerencial_entregas where data between p_de and p_ate),
    'r', (select jsonb_agg(jsonb_build_array(data, rota, transportadora, status, inicio, fim, alerta))
          from gerencial_rotas where data between p_de and p_ate),
    'p', (select jsonb_agg(jsonb_build_array(data->>'data', data->>'rota', data->>'codigo', data->>'nova_data', data->>'tipo', data->>'obs'))
          from docs where path like 'reprog/%' and data->>'data' between p_de::text and p_ate::text),
    'at', (select max(atualizado) from gerencial_rotas));
end $$;
revoke all on function public.ciclo_torre(date, date) from public, anon;
grant execute on function public.ciclo_torre(date, date) to authenticated;

-- Leitura aberta (sem login): qualquer pessoa com o endereço vê o portal; importar e excluir continua só com login da Torre.
drop policy if exists "ciclo ler" on public.ciclo_docs;
create policy "ciclo ler" on public.ciclo_docs for select to anon, authenticated using (true);
grant select on public.ciclo_docs to anon;
-- ciclo_torre sem a checagem de tem_acesso() e liberada para anon (ver a versão aplicada no projeto):
--   grant execute on function public.ciclo_torre(date, date) to anon, authenticated;

-- Para quem entrou com login: public.ciclo_torre_login(de, ate), igual à ciclo_torre mais o id de cada entrega
-- e os alertas da Torre (docs 'alertas/…', sem quem registrou). Só para authenticated com tem_acesso().
-- O Ciclo grava alertas na Torre em public.docs ('alertas/…', origem = 'ciclo') pela regra "alertas" do setup.sql.

-- Logos e nomes das redes cadastrados na Torre (docs 'logos/…') para o PDF por rede: public.ciclo_logos(), leitura aberta.

-- Importar e atualizar sem login (pedido do responsável em 24/12): anon pode inserir e atualizar importacoes/, partes/ e obs/
-- (até 400 KB por documento); excluir continua só com login. Ver migração ciclo_import_aberto.
