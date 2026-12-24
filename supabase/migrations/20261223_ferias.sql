-- Férias dos técnicos: o técnico não conta na escala entre inicio e fim (inclusive).
-- Ao passar o último dia, o app apaga o registro automaticamente.
create table if not exists public.ferias (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tecnico_id uuid not null references public.tecnicos(id) on delete cascade,
  inicio date not null,
  fim date not null,
  created_at timestamptz not null default now(),
  constraint ferias_datas check (fim >= inicio and fim - inicio <= 90)
);
create index if not exists ferias_user_idx on public.ferias (user_id, fim);

alter table public.ferias enable row level security;

create policy "dono: leitura" on public.ferias for select to authenticated
  using ((select auth.uid()) = user_id and (select private.usuario_permitido()));
create policy "dono: inserir" on public.ferias for insert to authenticated
  with check ((select auth.uid()) = user_id and (select private.usuario_permitido()));
create policy "dono: alterar" on public.ferias for update to authenticated
  using ((select auth.uid()) = user_id and (select private.usuario_permitido()))
  with check ((select auth.uid()) = user_id and (select private.usuario_permitido()));
create policy "dono: apagar" on public.ferias for delete to authenticated
  using ((select auth.uid()) = user_id and (select private.usuario_permitido()));

create or replace function private.limite_ferias()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.ferias where user_id = new.user_id) >= 300 then
    raise exception 'Limite de férias atingido' using errcode = 'P0001';
  end if;
  return new;
end; $$;

create trigger trg_historico after insert or delete or update on public.ferias
  for each row execute function private.registrar_historico();
create trigger trg_limite_ferias before insert or delete or update on public.ferias
  for each statement execute function private.checar_limite_escrita();
create trigger trg_max_ferias before insert on public.ferias
  for each row execute function private.limite_ferias();
