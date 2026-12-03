-- Gestão de Canhotos (/canhotos/) — acesso e armazenamento da base no Supabase.
-- Rodar uma vez no SQL Editor, depois do setup.sql. Não contém senhas nem dados de notas.
--
-- A base cruzada (relatório de NFs × EasyDoc) fica em public.docs, no documento 'canhotos/base'.
-- Só quem está em public.canhotos_acesso lê esse documento; só quem tem editor = true grava.
-- Os demais logins da Torre (inclusive editores da Torre) não leem nem alteram nada em 'canhotos/%'.

create table if not exists public.canhotos_acesso (
  usuario   text primary key references public.acessos(usuario) on update cascade on delete cascade,
  editor    boolean not null default false,
  criado_em timestamptz not null default now()
);
alter table public.canhotos_acesso enable row level security;

create or replace function public.pode_canhotos() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.canhotos_acesso c join public.acessos a on a.usuario = c.usuario
                 where a.user_id = auth.uid())
$$;
create or replace function public.edita_canhotos() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select c.editor from public.canhotos_acesso c join public.acessos a on a.usuario = c.usuario
                   where a.user_id = auth.uid()), false)
$$;

drop policy if exists "ler o proprio acesso canhotos" on public.canhotos_acesso;
create policy "ler o proprio acesso canhotos" on public.canhotos_acesso for select to authenticated
  using (usuario = (select a.usuario from public.acessos a where a.user_id = auth.uid()));

-- As regras gerais da Torre deixam de valer para 'canhotos/%'
drop policy if exists "ler docs" on public.docs;
create policy "ler docs" on public.docs for select to authenticated
  using (public.tem_acesso() and path not like 'canhotos/%');
drop policy if exists "editor grava docs" on public.docs;
create policy "editor grava docs" on public.docs for all to authenticated
  using (public.eh_editor() and path not like 'canhotos/%')
  with check (public.eh_editor() and path not like 'canhotos/%');

drop policy if exists "canhotos ler" on public.docs;
create policy "canhotos ler" on public.docs for select to authenticated
  using (path like 'canhotos/%' and public.pode_canhotos());
drop policy if exists "canhotos gravar" on public.docs;
create policy "canhotos gravar" on public.docs for all to authenticated
  using (path like 'canhotos/%' and public.edita_canhotos())
  with check (path like 'canhotos/%' and public.edita_canhotos());

grant select on public.canhotos_acesso to authenticated;
grant execute on function public.pode_canhotos() to authenticated;
grant execute on function public.edita_canhotos() to authenticated;

-- Liberar ou retirar alguém (o login precisa existir em public.acessos; crie com public.criar_login):
--   insert into public.canhotos_acesso (usuario, editor) values ('usuario', true)
--     on conflict (usuario) do update set editor = excluded.editor;
--   delete from public.canhotos_acesso where usuario = 'usuario';
