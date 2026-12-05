-- Run after the migration. All test answers are rolled back.
begin;
select set_config('rsvp_test.id', gen_random_uuid()::text, true);
select set_config('rsvp_test.message_id', gen_random_uuid()::text, true);
select set_config('rsvp_test.empty_id', gen_random_uuid()::text, true);
select set_config('rsvp_test.boundary_id', gen_random_uuid()::text, true);
set local role anon;

select public.confirmar_presenca(
  current_setting('rsvp_test.id')::uuid, true, '  Ana   Maria ', 'D’Ávila',
  '[{"nome":"José","sobrenome":"Silva","tipo":"adulto"},{"nome":"Luísa","sobrenome":"Silva","tipo":"crianca"}]'::jsonb
);
select public.confirmar_presenca(
  current_setting('rsvp_test.id')::uuid, true, '  Ana   Maria ', 'D’Ávila',
  '[{"nome":"José","sobrenome":"Silva","tipo":"adulto"},{"nome":"Luísa","sobrenome":"Silva","tipo":"crianca"}]'::jsonb
);

-- The old calls above omit the new optional parameter and must keep working.
select public.confirmar_presenca(current_setting('rsvp_test.message_id')::uuid, false, '', '', '[]'::jsonb, E'  Parabéns, Luigi!\nUm abraço.  ');
select public.confirmar_presenca(current_setting('rsvp_test.message_id')::uuid, false, '', '', '[]'::jsonb, E'  Parabéns, Luigi!\nUm abraço.  ');
select public.confirmar_presenca(current_setting('rsvp_test.empty_id')::uuid, false, '', '', '[]'::jsonb, E' \n\t ');
select public.confirmar_presenca(current_setting('rsvp_test.boundary_id')::uuid, false, '', '', '[]'::jsonb, repeat('a', 2000));

do $$
declare
  bad_guests jsonb;
begin
  begin
    perform public.confirmar_presenca(gen_random_uuid(), true, ' ', 'Silva', '[]'::jsonb);
    raise exception 'Accepted missing first name';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.confirmar_presenca(gen_random_uuid(), true, 'Ana', '', '[]'::jsonb);
    raise exception 'Accepted missing surname';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.confirmar_presenca(gen_random_uuid(), true, '123', 'Silva', '[]'::jsonb);
    raise exception 'Accepted numeric name';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.confirmar_presenca(gen_random_uuid(), true, repeat('a', 81), 'Silva', '[]'::jsonb);
    raise exception 'Accepted oversized name';
  exception when sqlstate '22023' then null;
  end;
  for bad_guests in select value from jsonb_array_elements('[
    null, {}, [null], [{}],
    [{"nome":"Ana","sobrenome":"Silva","tipo":"outro"}],
    [{"nome":"Ana","sobrenome":"","tipo":"adulto"}],
    [{"nome":7,"sobrenome":"Silva","tipo":"adulto"}]
  ]'::jsonb) loop
    begin
      perform public.confirmar_presenca(gen_random_uuid(), true, 'Ana', 'Silva', bad_guests);
      raise exception 'Accepted invalid companions';
    exception when sqlstate '22023' then null;
    end;
  end loop;
  begin
    perform public.confirmar_presenca(gen_random_uuid(), false, '', '', '[{"nome":"Ana","sobrenome":"Silva","tipo":"adulto"}]'::jsonb);
    raise exception 'Accepted companions with a declined answer';
  exception when sqlstate '22023' then null;
  end;
  perform public.confirmar_presenca(gen_random_uuid(), false, '', '', '[]'::jsonb);
  begin
    perform public.confirmar_presenca(gen_random_uuid(), false, '', '', '[]'::jsonb, repeat('a', 2001));
    raise exception 'Accepted oversized message';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.confirmar_presenca(gen_random_uuid(), true, 'Ana', 'Silva', '[]'::jsonb, 'Mensagem de recusa');
    raise exception 'Accepted decline message for attending guest';
  exception when sqlstate '22023' then null;
  end;
end;
$$;

reset role;
do $$
begin
  if (select count(*) from public.confirmacoes where id = current_setting('rsvp_test.id')::uuid) <> 1 then
    raise exception 'Retry duplicated the answer';
  end if;
  if not exists (
    select 1 from public.confirmacoes where id = current_setting('rsvp_test.id')::uuid
      and nome = 'Ana Maria' and sobrenome = 'D’Ávila' and total_pessoas = 3
      and acompanhantes -> 0 ->> 'tipo' = 'adulto' and acompanhantes -> 1 ->> 'tipo' = 'crianca'
  ) then raise exception 'Stored answer differs from submitted group'; end if;
  if (select count(*) from public.confirmacoes where id = current_setting('rsvp_test.message_id')::uuid) <> 1
    or not exists (select 1 from public.confirmacoes where id = current_setting('rsvp_test.message_id')::uuid
      and not vai_participar and total_pessoas = 0 and mensagem = E'Parabéns, Luigi!\nUm abraço.')
  then raise exception 'Message was altered or retry duplicated the answer'; end if;
  if not exists (select 1 from public.confirmacoes where id = current_setting('rsvp_test.empty_id')::uuid and mensagem is null)
    or not exists (select 1 from public.confirmacoes where id = current_setting('rsvp_test.boundary_id')::uuid and char_length(mensagem) = 2000)
    or not exists (select 1 from public.confirmacoes where id = current_setting('rsvp_test.id')::uuid and mensagem is null)
  then raise exception 'Empty messages, message limit or legacy calls are incorrect'; end if;
  if (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = 'confirmar_presenca') <> 1
    or not has_function_privilege('anon', 'public.confirmar_presenca(uuid, boolean, text, text, jsonb, text)', 'EXECUTE')
  then raise exception 'RPC signature or execute privilege is incorrect'; end if;
  if has_table_privilege('anon', 'public.confirmacoes', 'SELECT')
    or has_table_privilege('anon', 'public.confirmacoes', 'INSERT')
    or has_table_privilege('anon', 'public.confirmacoes', 'UPDATE')
    or has_table_privilege('anon', 'public.confirmacoes', 'DELETE')
    or has_table_privilege('authenticated', 'public.confirmacoes', 'SELECT')
  then raise exception 'Public table access is allowed'; end if;
end;
$$;
select 'PASS: validation, companions, optional messages, line breaks, limits, retries, legacy calls and permissions' as result;
rollback;
