begin;

-- Temporarily public at the owner's request. Only confirmed guests are exposed.
-- Authentication rollout: docs/admin-organizacao-auth.md.
create function public.listar_confirmados_organizacao()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  with confirmados as (
    select id, nome, sobrenome, acompanhantes
    from public.confirmacoes
    where vai_participar
  ), pessoas as (
    select id::text || ':0' as id, nome, sobrenome, 'adulto'::text as tipo,
      concat_ws(' ', nome, sobrenome) as responsavel, true as principal
    from confirmados
    union all
    select c.id::text || ':' || a.posicao::text,
      a.pessoa ->> 'nome', a.pessoa ->> 'sobrenome', a.pessoa ->> 'tipo',
      concat_ws(' ', c.nome, c.sobrenome), false
    from confirmados c
    cross join lateral jsonb_array_elements(c.acompanhantes) with ordinality as a(pessoa, posicao)
  )
  select jsonb_build_object(
    'resumo', jsonb_build_object(
      'total', count(*),
      'adultos', count(*) filter (where tipo = 'adulto'),
      'criancas', count(*) filter (where tipo = 'crianca'),
      'confirmacoes', (select count(*) from confirmados)
    ),
    'pessoas', coalesce(jsonb_agg(jsonb_build_object(
      'id', id, 'nome', nome, 'sobrenome', sobrenome, 'tipo', tipo,
      'responsavel', responsavel, 'principal', principal
    ) order by lower(nome), lower(sobrenome), id), '[]'::jsonb)
  )
  from pessoas;
$$;

revoke all on function public.listar_confirmados_organizacao() from public, anon, authenticated;
grant execute on function public.listar_confirmados_organizacao() to anon, authenticated;

notify pgrst, 'reload schema';
commit;
