# Palpite Certo

Site de palpites de futebol com páginas para os jogos de hoje, amanhã e resultados. Os palpites são criados e publicados no painel administrativo e ficam guardados no Supabase.

## Configuração

1. Crie um projeto no [Supabase](https://supabase.com/).
2. No SQL Editor do projeto, execute [`supabase/schema.sql`](./supabase/schema.sql).
   Se já executou uma versão anterior do esquema, execute também [`supabase/migrations/20261026_expand_tip_pick.sql`](./supabase/migrations/20261026_expand_tip_pick.sql) para permitir palpites com várias linhas e até 1000 caracteres.
3. Copie `.env.example` para `.env.local` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` com a URL e a chave publicável (anon) do projeto.
4. Crie o utilizador do administrador em **Authentication → Users** e defina a palavra-passe inicial `qwe123`. Para entrar em `/admin`, use o email dessa conta e a palavra-passe. A autenticação e a verificação da palavra-passe são geridas pelo Supabase Auth; a palavra-passe não é incluída no código do site.
5. No SQL Editor, atribua o papel administrativo apenas ao email de confiança, substituindo o exemplo:

   ```sql
   update auth.users
   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
   where email = 'admin@example.com';
   ```

   A instrução deve atualizar apenas a conta pretendida. Termina e inicia sessão novamente para receber o papel no token. O site não disponibiliza registo público; o acesso e as alterações também são protegidos pelas políticas RLS do Supabase.
6. Reinicie o servidor de desenvolvimento depois de configurar as variáveis.

**Segurança:** `qwe123` é uma palavra-passe inicial fraca. Troque-a por uma palavra-passe forte e única antes de colocar o site em produção. As variáveis `VITE_` são incorporadas no bundle público: use apenas a chave anon/publicável do Supabase, nunca a `service_role`. As políticas RLS do esquema limitam a leitura pública a palpites publicados e reservam as alterações a administradores.

## Utilização

```sh
npm install
npm run dev
```

- `/` — página inicial com palpites e guias
- `/hoje` — palpites de hoje e jogos publicados
- `/amanha` — palpites de amanhã
- `/resultados` — palpites publicados com resultado definido
- `/guia-completo`, `/comparacao` — guias principais
- `/criar-conta`, `/verificar-conta` — guias de conta
- `/depositar-<casa>`, `/levantar-<casa>` — guias para ElephantBet, PremierBet e BantuBet
- `/levantamento-recusado`, `/fichas-rapidas`, `/fichas-zone-elephant`, `/fichas-zone-premier`
- `/metodos-pagamento`, `/unitel-money`, `/limites-depositos`, `/como-levantar`
- `/sobre-nos` — informação sobre o site e o seu conteúdo
- `/termos-de-uso` — termos e aviso sobre o caráter informativo do conteúdo
- `/admin` — início de sessão e gestão de palpites
- `/sitemap.xml` — sitemap das páginas públicas para motores de busca
- `/robots.txt` — regras de rastreamento e localização do sitemap
- `/palpite/:slug` — página indexável por jogo; `/palpite/:id/:slug` permanece como compatibilidade do painel

Os guias disponíveis em URLs limpas são páginas React pré-renderizadas no build, com conteúdo, metadados, canonical, hreflang e dados estruturados já no HTML inicial. Os artigos HTML antigos redireccionam para os novos endereços e não são incluídos no sitemap. O React Router trata a navegação no cliente e o prerender cria uma página `index.html` para cada rota indexável.

As páginas públicas carregam a zona `12217796` no HTML inicial e a zona `12217647` dentro do espaço publicitário. A exibição depende da disponibilidade do fornecedor, do domínio autorizado e de bloqueadores do navegador; o painel `/admin` não carrega o anúncio do espaço. As páginas de hoje, amanhã e resultados são renderizadas no Worker com os palpites publicados, enquanto os guias e a informação institucional ficam na Home e nas páginas de guia. O acesso ao painel é servido sem o HTML pré-renderizado da página inicial e fica marcado como `noindex`.

No painel `/admin`, as secções **Palpites de hoje**, **Palpites de amanhã** e **Publicar resultados** separam as tarefas. O campo **Palpite** aceita várias informações em linhas separadas, até 1000 caracteres. Os palpites ficam persistidos na tabela `public.tips` do Supabase e as quebras de linha são preservadas no site. Ao publicar um palpite, ele aparece na página pública da data selecionada; rascunhos ficam visíveis apenas a administradores. Depois do jogo, abra **Publicar resultados**, escolha o jogo, defina se acertou ou falhou e informe o placar. Essa ação publica o resultado na página pública **Resultados**.

O ficheiro `data/palpites.json` é a fonte editorial para páginas estáticas de jogos. Adicione apenas partidas confirmadas, com slug único, análise original e dados verificados; o build gera o HTML em `/palpite/<slug>/`, actualiza `/hoje` quando a data coincide e inclui a rota no sitemap. Após o jogo, preencha `resultado` e volte a compilar. A lista começa vazia para evitar publicar confrontos, horários ou odds inventados.

Os palpites geridos no painel Supabase continuam disponíveis. O sitemap do Worker inclui as páginas desses palpites e o Worker serve as páginas individuais com URL limpa `/palpite/<equipas>-vs-<equipas>`; se houver repetição do mesmo confronto, o sitemap acrescenta a data para manter slugs únicos. Palpites não publicados não são acessíveis publicamente.

Para publicar um novo palpite editorial:

1. Edite `data/palpites.json` e acrescente `slug`, `timeA`, `timeB`, `liga`, `dataHora` (ISO 8601), `mercado`, `odd` e `analise`. Use `resultado` quando estiver confirmado.
2. Confirme que o slug está em minúsculas, usa hífens, é único e que os factos/horários foram verificados.
3. Execute `npm run build`; o prerender cria a rota de jogo e actualiza o sitemap e as páginas de palpites.
4. Publique o directório `dist` e inspeccione a página, os metadados e o sitemap antes de partilhar.

Para validar a aplicação e preparar a publicação no Cloudflare Pages:

```sh
npm run build
npm run deploy
```

No Cloudflare Pages, defina a raiz do projeto como `.` (ou deixe-a vazia), o comando de build como `npm run build` e o diretório de saída como `dist`. O `wrangler.json` também declara esse diretório e as Pages Functions em `functions/` tratam o sitemap, o robots.txt e as páginas individuais dos palpites. Para testar localmente a aplicação já compilada, use `npm run preview`.

O `wrangler.json` contém `SUPABASE_URL` e `SUPABASE_ANON_KEY` como variáveis públicas das Pages Functions. O `vite.config.ts` reutiliza esses valores no bundle do site, pelo que o build no Cloudflare pode ligar-se ao Supabase sem depender de `.env.local`. Em desenvolvimento local, `.env.local` continua a ser aceite quando os valores não estão definidos no Wrangler. Só coloque aqui a URL do projeto e a chave `anon`/`publishable`: a chave pública é incorporada no site e não é um segredo. Nunca coloque a chave `service_role` neste ficheiro.

Se trocar de projeto Supabase, atualize os dois valores `SUPABASE_URL` e `SUPABASE_ANON_KEY` em `wrangler.json` e publique novamente.

Depois de publicar, envie `https://soccerpalpites.com/sitemap.xml` no Google Search Console. O sitemap lista as páginas públicas e todos os palpites publicados; `/admin` é excluída da indexação.

As páginas públicas definem título, descrição e URL canónica próprios; páginas de jogos são geradas apenas a partir do JSON editorial ou de palpites publicados. Não adicionamos uma lista genérica de clubes nem uma meta tag `keywords`, pois palavras-chave sem relação com o conteúdo não ajudam os visitantes e podem ser tratadas como spam. Estas práticas melhoram a clareza e a indexação, mas nenhuma alteração garante a primeira posição nos resultados do Google.
