begin;

alter table public.confirmacoes
  drop constraint mensagem_recusa_valida,
  add constraint mensagem_recusa_valida check (
    mensagem is null or (not vai_participar and char_length(mensagem) between 1 and 2000)
  );

create or replace function public.confirmar_presenca(
  p_request_id uuid,
  p_vai_participar boolean,
  p_nome text,
  p_sobrenome text,
  p_acompanhantes jsonb,
  p_mensagem text default null
)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  nome_limpo text := regexp_replace(btrim(coalesce(p_nome, '')), '[[:space:]]+', ' ', 'g');
  sobrenome_limpo text := regexp_replace(btrim(coalesce(p_sobrenome, '')), '[[:space:]]+', ' ', 'g');
  mensagem_limpa text := nullif(regexp_replace(coalesce(p_mensagem, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
begin
  if p_request_id is null or p_vai_participar is null
    or not public.acompanhantes_validos(p_acompanhantes)
    or length(nome_limpo) > 80 or length(sobrenome_limpo) > 80
    or (nome_limpo <> '' and nome_limpo !~ '[[:alpha:]]')
    or (sobrenome_limpo <> '' and sobrenome_limpo !~ '[[:alpha:]]')
    or (p_vai_participar and (nome_limpo = '' or sobrenome_limpo = ''))
    or (not p_vai_participar and p_acompanhantes <> '[]'::jsonb)
    or char_length(coalesce(p_mensagem, '')) > 2000
    or (p_vai_participar and mensagem_limpa is not null)
  then
    raise exception 'Dados de confirmação inválidos' using errcode = '22023';
  end if;

  insert into public.confirmacoes (id, vai_participar, nome, sobrenome, acompanhantes, mensagem)
  values (p_request_id, p_vai_participar, nome_limpo, sobrenome_limpo, p_acompanhantes, mensagem_limpa)
  on conflict (id) do nothing;
end;
$$;

notify pgrst, 'reload schema';
commit;
