# Especificação: restringir o painel da organização

## Estado atual

A rota `/admin/organizacao` e a função `public.listar_confirmados_organizacao()` estão abertas, por decisão do responsável pelo projeto. Qualquer pessoa que tenha o endereço ou consulte a API com a chave pública consegue ver os nomes dos confirmados, a classificação adulto/criança, o responsável pelo convite e os totais. Não há login implementado. A tabela `confirmacoes` continua sem leitura direta para visitantes; as mensagens de recusa não são retornadas pelo painel nem pela função de consulta.

A consulta usa `SECURITY DEFINER` e concessão explícita de `EXECUTE` para `anon` e `authenticated`. Essa concessão temporária é o ponto de exposição no banco. Esconder a rota ou adicionar apenas um guard Angular não restringe a API.

## Acesso desejado

Usar Supabase Auth com e-mail e senha. As contas da organização serão criadas pelo responsável no Supabase, sem cadastro público no painel. A tela de login ficará em `/admin/login`; usuários autenticados sem permissão verão uma tela de acesso negado, com opção de sair. Não haverá um e-mail de administrador embutido no código. O responsável precisará indicar os e-mails autorizados na implementação desta etapa.

## Banco e API

1. Criar `private.organizacao_admins` com `user_id uuid primary key references auth.users(id) on delete cascade`, `criado_em timestamptz not null default now()`. Habilitar RLS e não conceder privilégios a `anon` ou `authenticated`. Apenas operações administrativas confiáveis poderão cadastrar ou remover usuários.
2. Substituir a consulta por uma implementação `SECURITY INVOKER` que apenas chama `private.consultar_organizacao()`. A função interna será `SECURITY DEFINER`, com `search_path` vazio, verificará `auth.uid()` não nulo e a existência desse UUID em `private.organizacao_admins` antes de executar a consulta fixa atual. Emitirá SQLSTATE `42501` para usuário não autorizado. Conceder somente `USAGE` no schema privado e `EXECUTE` nessa função interna a `authenticated`; não conceder acesso às tabelas privadas nem expor o schema privado na Data API.
3. Na mesma migration, revogar `EXECUTE` da função pública de `PUBLIC` e `anon` e concedê-lo somente a `authenticated`. Não manter uma segunda função pública que contorne a checagem. Preservar o contrato `resumo` e `pessoas` para não alterar as regras de contagem.
4. Manter a função de envio `confirmar_presenca` pública para os convidados, e a tabela e as mensagens sem leitura direta. A autorização não deve depender de `user_metadata`, de parâmetros enviados pelo cliente, de uma senha em JavaScript ou de uma lista de e-mails no frontend.

## Interface e sessão

Instalar o SDK oficial com versão exata e lockfile atualizado. Criar um serviço único de autenticação com login, logout, recuperação de senha e acompanhamento das mudanças da sessão. Usar a chave pública existente; nunca enviar chave secret ou service role ao navegador. Validar a sessão com Supabase Auth antes de carregar dados. O guard da rota é um recurso de navegação; a permissão efetiva continuará no banco.

Enviar o access token no cabeçalho `Authorization: Bearer ...` da consulta ao painel. Ao sair, expirar a sessão ou receber rejeição de autorização, limpar imediatamente lista, totais e cache em memória. Não persistir a lista em localStorage. Manter os dados fora de logs, analytics e mensagens de erro. A função deve consultar a tabela de administradores em cada chamada, para que a remoção de acesso tenha efeito mesmo com um token ainda válido.

## Validação e implantação

- Visitante anônimo não lê o painel nem chamando a API diretamente.
- Usuário autenticado sem permissão recebe acesso negado e não obtém nomes ou contagens.
- Organizador autorizado vê os mesmos totais e lista atuais.
- Remover o UUID da tabela de administradores bloqueia novas consultas com o mesmo token.
- Logout e expiração limpam os dados visíveis; login não interfere na página pública do convite.
- Mensagens de quem recusou permanecem privadas; o envio de RSVP continua funcionando sem login.

Preparar e testar frontend e migration antes do corte. Criar o primeiro usuário e a respectiva permissão por um canal administrativo confiável. Aplicar as restrições do banco antes de publicar o frontend com autenticação: enquanto isso, o painel antigo poderá apresentar erro de acesso, sem expor dados. Validar anon, usuário comum e administrador após publicar. Uma reversão não deve restaurar o acesso público automaticamente.

Referências: [Supabase Auth](https://supabase.com/docs/guides/auth), [segurança da Data API](https://supabase.com/docs/guides/api/securing-your-api) e [funções de banco](https://supabase.com/docs/guides/database/functions).
