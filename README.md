# A aventura do Luigi

Experiência visual de aniversário em **Angular 19, TypeScript, HTML e SCSS**. Duas fases de papel recortado, empilhadas verticalmente: o mundo das colinas e um salão de festa com palco, mesa de DJ, balões e quatro convidados dançando. A câmera e o Luigi são controlados pelo scroll. Sem navegação entre páginas, Canvas ou motor de jogos.

## Executar

Requer Node.js **22.0+** (verificado com 22.11) ou 20.11+ e npm.

```sh
npm ci
npm start
```

Abra http://localhost:4200. Role com mouse, touchpad, toque ou teclado. Os controles de capítulos e os pontos no rodapé percorrem a mesma sequência de scroll. O logo retorna ao início.

```sh
npm run build
```

A versão de produção fica em `dist/luigi/browser/`. Imagens, fontes e sprites são locais. A confirmação de presença envia as respostas ao Supabase.

## Organização

- `src/app/birthday/birthday-page.component.*`: página, controles e leitura de scroll, organizada com `requestAnimationFrame` e listeners passivos.
- `src/app/birthday/journey.ts`: coreografia pura em progresso de 0 a 1, incluindo posições, saltos, entrada, câmera, saída e caminhada final.
- `components/luigi-character/`: atlas local, seleção de quadros, direção e recorte progressivo por `clip-path`.
- `components/green-pipe/`: fundo/abertura atrás do personagem e borda/corpo na frente, com a mesma linha de oclusão do recorte.
- `components/paper-cut-scene/`: céu, nuvens, montanhas, colinas, terreno e decoração com diferentes intensidades de parallax.
- `components/party-scene/`: salão próprio em HTML/CSS/SVG, com cortinas, piso de madeira, palco, mesa de papelão com dois toca-discos, caixas, cabos, bolo e decoração. Controla visibilidade e pausa da festa.
- `components/party-guest/`: renderização reutilizável dos atlas dos convidados, com animação CSS em passos e pequenos balanços.
- `src/assets/luigi/`: atlas, quadros originais e metadados da seleção.
- `src/assets/party/`: sprites originais, atlas, seleções de quadros, metadados e créditos do DJ Toad, Blue Toad, Professor Toad e Emcee Shy Guy.
- `src/assets/scenes/`: textura de papel e favicon. A paisagem é construída localmente em HTML/CSS/SVG.
- `src/assets/fonts/`: fontes Fraunces e Nunito, acompanhadas de suas licenças OFL.

## Como a sequência funciona

| Progresso | Ação |
| --- | --- |
| 0–3,5% | Luigi parado no lado esquerdo |
| 3,5–30% | Caminhada até o cano |
| 30–36,5% | Salto para alinhar os pés à abertura |
| 36,5–39,5% | Pequena pausa sobre a abertura, com pose lateral fixa |
| 39,5–47% | Descida vertical na mesma pose, encoberta gradualmente pelo cano |
| 49–65% | Câmera desce uma altura de tela, revelando a fase de baixo |
| 67–74,5% | Luigi sobe de dentro do cano da festa |
| 76–81,5% | Salto da borda até o chão, com a pose de pulo durante todo o arco |
| 81,5–98% | Caminhada para a direita |
| 98–100% | Luigi chega à festa e permanece parado dando joinha |

Posições e quadros são funções do progresso, sem acumular movimento por tempo. A rolagem inversa refaz o trajeto. Durante o movimento de câmera, os dois personagens estão integralmente recortados dentro dos canos. A única etapa que avança automaticamente é a passagem pelo cano no celular, descrita abaixo; fora dela, o personagem acompanha o scroll e para quando ele termina.

No celular (até 600 px), as duas caminhadas precisam de 60% menos rolagem, para o Luigi chegar mais rápido ao primeiro cano e à festa. Somente esses dois trechos são comprimidos: os saltos, a entrada e a saída dos canos e a descida da câmera mantêm seu espaço de rolagem. O percurso total ocupa cerca de 694 alturas de tela; o mínimo para telas baixas também é ajustado na mesma proporção. A coreografia, as posições dos personagens e os atalhos continuam iguais. Uma suavização curta acompanha a posição real do scroll e sua inércia nativa, em ambos os sentidos, sem interceptar o toque. Ela é desativada em modo de movimento reduzido. Os controles têm áreas de toque de pelo menos 44 px de altura e o rodapé respeita a área segura inferior do aparelho.

Ao começar a descer no primeiro cano, um gesto de avanço inicia a passagem automática até Luigi sair do segundo cano e pousar no chão (`STAGES.sink` até `STAGES.landed`). Na volta, ao começar a entrar no cano da festa, a mesma sequência roda em sentido contrário: ele desce, a câmera sobe, ele sai do primeiro cano e pousa no chão do cenário inicial (`STAGES.emerged` até `STAGES.approach`). Cada sentido dura cerca de 2,4 segundos, proporcionalmente menos quando já começou, e usa um único `requestAnimationFrame` para mover o scroll real. Depois do pouso, a caminhada volta a depender do visitante. Vale para telas de até 600 px ou ponteiro de toque, inclusive celulares exibindo layout de computador. Um novo toque, roda do mouse ou tecla de navegação interrompe o trecho; cada sentido só pode disparar outra vez depois de voltar para antes da respectiva entrada. Abrir/restaurar a página dentro do cano não inicia a passagem. Os atalhos de início e festa têm prioridade; o atalho de entrada completa a passagem no celular. Em movimento reduzido, o destino é aplicado imediatamente. Ocultar a aba ou sair da página cancela a animação.

O cenário usa `100dvh` para acompanhar a barra do navegador, com fallback de altura para navegadores antigos. Os controles ficam no fundo da área visível, sem uma faixa externa quando a barra recolhe. Mudanças de altura e orientação preservam a etapa atual, inclusive durante a passagem. O zoom por pinça não redimensiona o cenário. Se o teclado alterar a altura com o formulário aberto, o cenário atrás do diálogo fica congelado até fechá-lo.

Os convidados dançam continuamente com o salão visível, mesmo quando o scroll parar. Ao completar a caminhada, Luigi permanece parado com a pose frontal de joinha de *Paper Mario: The Origami King*. A posição dele na fase e a câmera permanecem determinadas pelo scroll. Ao rolar para trás, ele sai da pose de chegada e retoma a caminhada.

O botão **Pausar festa / Retomar festa** interrompe ou retoma os quadros dos convidados, balanços, balões e discos. Luigi mantém seu joinha estático. A preferência de pausa é mantida ao sair e voltar ao salão durante a mesma visita.

Um `IntersectionObserver` pausa a festa fora da área visível; `visibilitychange` pausa quando a aba é ocultada. Não há um loop JavaScript adicional atualizando os convidados: a animação roda em CSS.

O controle **Animações ativadas / Menos movimento** desativa o parallax e as danças, mantendo os convidados em poses estáticas. `prefers-reduced-motion` já inicia nesse modo e remove a rolagem suave dos atalhos. A narrativa continua disponível pelo scroll. Não há áudio.

## Sprites e créditos

Sprites originais de Luigi de *Paper Mario: The Origami King*, da Nintendo, fornecidos pela [referência solicitada no The Spriters Resource](https://www.spriters-resource.com/nintendo_switch/papermariotheorigamiking/asset/136282/). Pacote publicado por **Fawfulthegreat64**, com contribuição de **Penky**.

O pacote foi examinado por uma folha de contato dos quadros individuais. Não foi presumida uma animação pronta: foram selecionadas as poses de `Individual frames/1/R/`:

- `0027`: repouso lateral, também usado ao descer para dentro e emergir dos canos;
- `0030` a `0035`: seis poses para o ciclo de caminhada;
- `0051`: pulo ao subir no primeiro cano e saltar do segundo até o chão, inclusive no percurso inverso;
- `0121`: pose frontal preservada no atlas, sem uso na coreografia;
- `0225`: pose frontal de joinha na chegada, estática e sem espelhamento.

Os PNGs originais são preservados em `src/assets/luigi/originals/`. O atlas remove somente margens transparentes e alinha os pés em células de 160 × 272 px, sem redesenhar ou redimensionar a arte. Os quadros dessa pasta olham para a esquerda; a direção para a direita usa espelhamento horizontal no CSS. `frames.json` registra os arquivos e índices.

Para reconstruir o atlas a partir do ZIP original (opcional; os arquivos prontos já estão no projeto):

```sh
python -m pip install pillow
python scripts/prepare-sprites.py caminho/para/136282.zip
```

Para os novos convidados, a seleção e os créditos completos estão em [`src/assets/party/README.md`](src/assets/party/README.md). O script `scripts/prepare-party-sprites.py` reconstrói os quatro atlas a partir dos recursos originais extraídos.

O joinha usa o quadro original `Pera_Albedo.0225.png`, incluído no mesmo atlas da caminhada e do pulo (`luigi-journey-jump-atlas.png`). Não há uma animação de dança de Luigi no estado final da página.

## Verificar

```sh
npm test
```

22 testes verificam a coreografia, a redução das caminhadas no celular, as regras de confirmação de presença e a busca por convidados no painel.

Para o teste de integração, mantenha `npm start` em outro terminal:

```sh
npx playwright install chromium
npm run test:browser
```

O teste usa Chromium isolado em 1440 × 900, 390 × 844 e 320 × 568. Verifica sprites/fontes, scroll real com roda do mouse e gesto de toque emulado, repouso ao parar, direção ao voltar, máscaras, posição da câmera, saída, atalhos e largura da página. Também verifica o joinha estático de Luigi ao lado dos quatro convidados dançando, pausa/retomada, retorno do joinha à caminhada, suspensão fora da cena e redução de movimento. Capturas das etapas ficam em `test-results/`.

O teste móvel cobre dimensões responsivas; a interação por toque deve ser conferida também no dispositivo desejado. As informações definitivas de data e local da festa ainda precisam ser preenchidas.

Execute `npm run test:mobile:pipe` para verificar a passagem automática com roda e gesto de toque, pouso, interrupção, retorno, atalhos, movimento reduzido, mudanças de altura, orientação, zoom e formulário. O teste inclui telas de 390 e 320 px, um celular com layout largo e desktop. As mudanças de viewport são simuladas: a barra do Chrome Android expandida/recolhida ainda precisa ser conferida no aparelho real.

## Confirmação de presença

O botão **Confirmar presença**, no cenário da festa, abre um formulário em diálogo. Ao escolher **Sim**, o visitante precisa informar nome e sobrenome. Ele pode adicionar até 20 acompanhantes, cada um com nome, sobrenome e classificação **Adulto** ou **Criança**. Os acompanhantes podem ser removidos antes do envio. Ao escolher **Não**, o nome é opcional e os acompanhantes são removidos.

O projeto Supabase `niver-luigi` é configurado em `src/assets/config/supabase.json`, com a URL e a chave **pública** do projeto. Esse arquivo é entregue ao navegador; nunca coloque senha do banco, chave secret ou service role nele. Não é necessário instalar o SDK: o serviço usa a API REST do Supabase.

Ao escolher **Não vou conseguir**, aparece diretamente **Deixe uma mensagem para o Luigi**: um campo opcional de até 2.000 caracteres, com quebras de linha e contador. Nome e sobrenome continuam opcionais. Ao mudar para **Sim**, o campo é escondido e o texto é limpo. Uma falha de conexão mantém o texto para uma nova tentativa. A mensagem é privada e fica na coluna `mensagem` da tabela `confirmacoes`; textos vazios são salvos como `null`.

A migration `20261205021010_mensagem_recusa_convite.sql` adiciona a coluna e substitui a função de envio com o parâmetro opcional `p_mensagem`. Ela deve ser aplicada antes de usar a versão do formulário com mensagens. Os envios antigos continuam funcionando sem esse parâmetro. A API e a tabela validam o limite de texto e só aceitam mensagem para respostas de quem não vai participar. Os testes de banco em `supabase/tests/rsvp.sql` usam rollback e cobrem compatibilidade, permissões, mensagens, limite e novas tentativas.

A migration `20261205021620_mensagem_2000_caracteres.sql` amplia o limite da API e da tabela para 2.000 caracteres e já foi aplicada ao projeto `niver-luigi`. Em um novo projeto, aplique todas as migrations em ordem.

A migration `supabase/migrations/202612040001_rsvp.sql` cria a tabela `confirmacoes` e a função `confirmar_presenca`. Cada resposta guarda o nome do visitante, a lista de acompanhantes, a resposta, a data e o total de pessoas. Os dados podem ser consultados no **Table Editor → confirmacoes** do Supabase. A migration já foi aplicada ao projeto `niver-luigi`; em um novo projeto, aplique-a antes de usar o formulário.

A tabela tem RLS habilitada e não concede leitura ou escrita direta aos visitantes. A função pública de envio valida todos os dados e grava a resposta inteira em uma transação. A função de consulta do painel retorna somente os dados descritos na seção de organização abaixo. O identificador da resposta evita duplicação ao tentar novamente o mesmo envio após uma falha de conexão, durante a mesma visita. Um novo acesso ou navegador pode enviar outra resposta; não há deduplicação por nome. A tela de sucesso só aparece depois da resposta positiva do servidor.

O Security Advisor pode indicar RLS sem políticas e função `SECURITY DEFINER` pública: são intencionais nesta arquitetura, pois não há acesso público à tabela e a função de envio usa SQL fixo e `search_path` vazio. Consulte a documentação de [funções de banco](https://supabase.com/docs/guides/database/functions) para essa configuração. O endpoint é público e não exige login de convidados.

Com `npm start` em execução, rode `npm run test:rsvp:browser` para testar o formulário em desktop e dois tamanhos de celular. Esse teste simula a API, sem cadastrar convidados no banco real, e cobre campos obrigatórios, tipo dos acompanhantes, remoção, falha, nova tentativa, recusa, fechamento e reabertura do diálogo. Defina `APP_URL` para usar outro endereço; o padrão deste teste é `http://127.0.0.1:4200`.

## Painel da organização

Abra `/admin/organizacao` para consultar o total de pessoas, adultos, crianças e a lista de confirmados. A lista inclui cada pessoa que confirmou e seus acompanhantes, com busca por nome ou responsável, filtro adulto/criança e atualização manual. A confirmação principal conta como um adulto; os acompanhantes seguem o tipo informado no formulário. Quem recusou não entra na lista ou nas contagens.

**O painel está aberto, sem login, por decisão do responsável pelo projeto.** A função pública `listar_confirmados_organizacao()` expõe somente os dados usados na lista e nas contagens. Ela não libera acesso direto à tabela e não retorna mensagens de recusa. O contrato é `{ resumo: { total, adultos, criancas, confirmacoes }, pessoas: [{ id, nome, sobrenome, tipo, responsavel, principal }] }`. Os totais e a lista são obtidos da mesma consulta, inclusive quando houver mais de mil pessoas.

A migration `20261205021928_painel_organizacao_publico.sql` já foi aplicada ao Supabase. `supabase/tests/organizacao.sql` verifica as contagens, acompanhantes, exclusão de ausentes e privacidade das mensagens usando rollback. Rode `npm run test:admin:browser` com o servidor local em execução para testar desktop e celulares. A especificação de autenticação futura está em [`docs/admin-organizacao-auth.md`](docs/admin-organizacao-auth.md).

Na hospedagem estática, configure fallback de rotas para `index.html`, para que abrir ou recarregar `/admin/organizacao` funcione diretamente.

## Site publicado

Convite: [niver-luigi-aventura.thiagoliveira.chatgpt.site](https://niver-luigi-aventura.thiagoliveira.chatgpt.site).

Painel aberto: [Organização](https://niver-luigi-aventura.thiagoliveira.chatgpt.site/admin/organizacao).

A hospedagem usa Sites, projeto `appgprj_6b1375000cec8191ae4972e26e981a70`. O código publicado foi preparado na cópia isolada `.site-publish/niver-luigi`, ignorada no Git do projeto principal, preservando o remoto GitHub original. Nessa cópia, a saída Angular usa `{ "base": "dist", "browser": "" }`, com o manifesto `.openai/hosting.json` apontando para `dist`. As alterações futuras devem ser sincronizadas nessa cópia e publicadas como uma nova versão do mesmo Site. A versão inicial foi gerada remotamente após uma falha do empacotador local no Windows.
