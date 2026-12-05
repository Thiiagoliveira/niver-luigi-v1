begin;

-- Validate the complete group in PostgreSQL as well as in the form.
create or replace function public.acompanhantes_validos(p_acompanhantes jsonb)
returns boolean
language plpgsql immutable
set search_path = ''
as $$
declare
  acompanhante jsonb;
begin
  if p_acompanhantes is null or jsonb_typeof(p_acompanhantes) <> 'array' then return false; end if;
  if jsonb_array_length(p_acompanhantes) > 20 then return false; end if;
  for acompanhante in select value from jsonb_array_elements(p_acompanhantes) loop
    if jsonb_typeof(acompanhante) <> 'object'
      or jsonb_typeof(acompanhante -> 'nome') is distinct from 'string'
      or jsonb_typeof(acompanhante -> 'sobrenome') is distinct from 'string'
      or jsonb_typeof(acompanhante -> 'tipo') is distinct from 'string'
      or length(btrim(acompanhante ->> 'nome')) not between 1 and 80
      or length(btrim(acompanhante ->> 'sobrenome')) not between 1 and 80
      or (acompanhante ->> 'nome') !~ '[[:alpha:]]'
      or (acompanhante ->> 'sobrenome') !~ '[[:alpha:]]'
      or (acompanhante ->> 'tipo') not in ('adulto', 'crianca')
    then return false; end if;
  end loop;
  return true;
end;
$$;

create table public.confirmacoes (
  id uuid primary key,
  criado_em timestamptz not null default now(),
  vai_participar boolean not null,
  nome text not null default '',
  sobrenome text not null default '',
  acompanhantes jsonb not null default '[]'::jsonb,
  total_pessoas integer generated always as (
    case when vai_participar then 1 + jsonb_array_length(acompanhantes) else 0 end
  ) stored,
  constraint nome_valido check (length(nome) <= 80 and (nome = '' or nome ~ '[[:alpha:]]')),
  constraint sobrenome_valido check (length(sobrenome) <= 80 and (sobrenome = '' or sobrenome ~ '[[:alpha:]]')),
  constraint nome_obrigatorio_quando_presente check (
    not vai_participar or (length(btrim(nome)) > 0 and length(btrim(sobrenome)) > 0)
  ),
  constraint acompanhantes_validos check (public.acompanhantes_validos(acompanhantes)),
  constraint ausente_sem_acompanhantes check (vai_participar or acompanhantes = '[]'::jsonb)
);

alter table public.confirmacoes enable row level security;
revoke all on table public.confirmacoes from public, anon, authenticated;
grant select, insert, update, delete on table public.confirmacoes to service_role;

-- The public API only submits a whole answer; it cannot read or modify the guest list.
create or replace function public.confirmar_presenca(
  p_request_id uuid,
  p_vai_participar boolean,
  p_nome text,
  p_sobrenome text,
  p_acompanhantes jsonb
)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  nome_limpo text := regexp_replace(btrim(coalesce(p_nome, '')), '[[:space:]]+', ' ', 'g');
  sobrenome_limpo text := regexp_replace(btrim(coalesce(p_sobrenome, '')), '[[:space:]]+', ' ', 'g');
begin
  if p_request_id is null or p_vai_participar is null
    or not public.acompanhantes_validos(p_acompanhantes)
    or length(nome_limpo) > 80 or length(sobrenome_limpo) > 80
    or (nome_limpo <> '' and nome_limpo !~ '[[:alpha:]]')
    or (sobrenome_limpo <> '' and sobrenome_limpo !~ '[[:alpha:]]')
    or (p_vai_participar and (nome_limpo = '' or sobrenome_limpo = ''))
    or (not p_vai_participar and p_acompanhantes <> '[]'::jsonb)
  then
    raise exception 'Dados de confirmação inválidos' using errcode = '22023';
  end if;

  insert into public.confirmacoes (id, vai_participar, nome, sobrenome, acompanhantes)
  values (p_request_id, p_vai_participar, nome_limpo, sobrenome_limpo, p_acompanhantes)
  on conflict (id) do nothing;
end;
$$;

revoke all on function public.acompanhantes_validos(jsonb) from public, anon, authenticated;
revoke all on function public.confirmar_presenca(uuid, boolean, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.confirmar_presenca(uuid, boolean, text, text, jsonb) to anon, authenticated;

commit;
