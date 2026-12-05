-- Public organization data is temporary and explicitly requested by the owner.
-- All test submissions are rolled back; existing confirmations are preserved.
begin;
set local role anon;
do $$
declare
  antes jsonb := public.listar_confirmados_organizacao();
  depois jsonb;
  grupo uuid := gen_random_uuid();
  outro uuid := gen_random_uuid();
  ausente uuid := gen_random_uuid();
begin
  perform public.confirmar_presenca(grupo, true, 'ZTeste José', 'Ávila',
    '[{"nome":"ZTeste Adulto","sobrenome":"Ávila","tipo":"adulto"},{"nome":"ZTeste Luísa","sobrenome":"Silva","tipo":"crianca"}]'::jsonb);
  perform public.confirmar_presenca(outro, true, 'ZTeste Ana', 'Maria', '[]'::jsonb);
  perform public.confirmar_presenca(ausente, false, 'ZTeste Ausente', 'Silva', '[]'::jsonb, 'Mensagem privada de teste');
  depois := public.listar_confirmados_organizacao();

  if (depois #>> '{resumo,total}')::int <> (antes #>> '{resumo,total}')::int + 4
    or (depois #>> '{resumo,adultos}')::int <> (antes #>> '{resumo,adultos}')::int + 3
    or (depois #>> '{resumo,criancas}')::int <> (antes #>> '{resumo,criancas}')::int + 1
    or (depois #>> '{resumo,confirmacoes}')::int <> (antes #>> '{resumo,confirmacoes}')::int + 2
  then raise exception 'Organization totals are incorrect'; end if;

  if not exists (select 1 from jsonb_array_elements(depois -> 'pessoas') p
      where p ->> 'id' = grupo::text || ':0' and p ->> 'tipo' = 'adulto' and (p ->> 'principal')::boolean)
    or not exists (select 1 from jsonb_array_elements(depois -> 'pessoas') p
      where p ->> 'id' = grupo::text || ':2' and p ->> 'tipo' = 'crianca'
        and p ->> 'responsavel' = 'ZTeste José Ávila' and not (p ->> 'principal')::boolean)
    or exists (select 1 from jsonb_array_elements(depois -> 'pessoas') p
      where p ->> 'id' like ausente::text || ':%' or p ? 'mensagem' or p ? 'criado_em')
    or depois::text like '%Mensagem privada de teste%'
  then raise exception 'Guest list is missing people or exposes declined data'; end if;

  if has_table_privilege('anon', 'public.confirmacoes', 'SELECT')
    or has_table_privilege('anon', 'public.confirmacoes', 'UPDATE')
    or has_table_privilege('anon', 'public.confirmacoes', 'DELETE')
  then raise exception 'Direct table privileges changed'; end if;
end;
$$;
select 'PASS: anonymous read, confirmed guests, companions, adult/child counts, declined exclusion and private messages' as result;
rollback;
