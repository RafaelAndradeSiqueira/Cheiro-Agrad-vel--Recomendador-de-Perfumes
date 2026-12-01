# Cheiro Agradável - Recomendador de Perfumes

**Autor:** Rafael de Andrade

Motor de recomendação de perfumes baseado em **dados e similaridade**, não em chat. O usuário informa os perfumes que já usa (Modo 1) ou suas preferências olfativas (Modo 2), escolhe **onde** vai usar o perfume, e o sistema:

1. monta um perfil olfativo;
2. busca candidatos no **pgvector** (embeddings) e por **notas e famílias em comum** (SQL);
3. ordena com um **ranking híbrido e transparente**, em que a **ocasião de uso pesa diretamente na nota final**;
4. diversifica o resultado (MMR, um flanker por linha e no máximo duas fragrâncias por marca);
5. pede a uma **LLM via OpenRouter** apenas a **explicação** em português, com JSON validado e barreira anti-alucinação. Se a LLM falhar, a explicação vem de um template determinístico.

> A LLM nunca escolhe perfumes. Todo perfume recomendado vem do banco, e toda nota citada é verificada contra os dados.

Stack: NestJS 12, Prisma 7, PostgreSQL 18 + pgvector 0.8, React 19 + Vite 8 + Tailwind 4, OpenRouter (embeddings e chat), Docker Compose.

---

## Sumário

- [Pré-requisitos](#pré-requisitos)
- [Configuração](#configuração)
- [Subindo o projeto](#subindo-o-projeto)
- [Acessos](#acessos)
- [Comandos do dia a dia](#comandos-do-dia-a-dia)
- [Logs, parar e reiniciar](#logs-parar-e-reiniciar)
- [Persistência e backup](#persistência-e-backup)
- [Produção](#produção)
- [Como a recomendação funciona](#como-a-recomendação-funciona)
- [IA: embeddings e LLM](#ia-embeddings-e-llm)
- [Migrations e pgvector](#migrations-e-pgvector)
- [Testes](#testes)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Limitações dos dados e custos](#limitações-dos-dados-e-custos)
- [Dados e licença](#dados-e-licença)

---

## Pré-requisitos

- **Docker** com **Docker Compose v2** (Docker Desktop no Windows/macOS ou Docker Engine no Linux). Não é preciso instalar Node, PostgreSQL nem Redis.
- Uma **chave do OpenRouter** (https://openrouter.ai/keys). O plano gratuito funciona (veja [limites](#limitações-dos-dados-e-custos)).
- Opcional: uma chave do **LangSmith** para rastrear as chamadas à LLM.

## Configuração

Copie o arquivo de exemplo e preencha os valores:

```bash
cp .env.example .env
```

| Variável                                            | Para que serve                                                               |
| --------------------------------------------------- | ---------------------------------------------------------------------------- |
| `NODE_ENV`                                          | `development` (padrão, com hot reload) ou `production`                       |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Credenciais do banco criado pelo Compose                                     |
| `JWT_ACCESS_SECRET`                                 | Segredo do JWT (mínimo de 32 caracteres; gere com `openssl rand -base64 48`) |
| `JWT_ACCESS_TTL_SECONDS`                            | Validade do token de acesso, em segundos (padrão 900)                        |
| `REFRESH_TOKEN_TTL_DAYS`                            | Validade da sessão (cookie de renovação), em dias (padrão 14)                |
| `FRONTEND_ORIGIN`                                   | Origem do frontend liberada no CORS (padrão `http://localhost:5173`)         |
| `LOG_LEVEL`                                         | Nível dos logs: `fatal`, `error`, `warn`, `info`, `debug`, `trace`, `silent` |
| `TRUST_PROXY_HOPS`                                  | Quantos proxies existem na frente da API (1 localmente, 2 com Caddy + nginx) |
| `OPENROUTER_API_KEY`                                | Chave do OpenRouter (embeddings e explicações)                               |
| `OPENROUTER_BASE_URL`                               | Endereço da API do OpenRouter                                                |
| `OPENROUTER_EMBEDDING_MODEL`                        | Modelo de embeddings (padrão `nvidia/nemotron-3.5-embed-8b:free`)            |
| `EMBEDDING_DIMENSIONS`                              | Dimensão dos vetores; precisa ser 1024 (mudar exige migration)               |
| `OPENROUTER_CHAT_MODELS`                            | Modelos de chat em ordem de preferência (fallback), separados por vírgula    |
| `OPENROUTER_TIMEOUT_MS`                             | Tempo máximo de cada chamada ao OpenRouter                                   |
| `OPENROUTER_DISABLE_REASONING`                      | Desliga o raciocínio oculto de modelos híbridos (evita respostas vazias)     |
| `LLM_TOTAL_BUDGET_MS`                               | Prazo total da explicação; depois disso, usa o template                      |
| `OPENROUTER_APP_NAME`                               | Nome do app enviado ao OpenRouter no cabeçalho `X-Title`                     |
| `LANGSMITH_TRACING`, `LANGSMITH_API_KEY`            | Tracing opcional das chamadas à LLM                                          |
| `LANGSMITH_PROJECT`                                 | Projeto do LangSmith onde as chamadas aparecem                               |
| `DB_HOST_PORT`, `BACKEND_PORT`, `FRONTEND_PORT`     | Portas publicadas no host (modo dev)                                         |
| `FRONTEND_PROD_PORT`                                | Porta do nginx no modo produção (padrão 8080)                                |

O `.env` real **nunca** é versionado (está no `.gitignore`). Nenhuma credencial fica nos Dockerfiles.

## Subindo o projeto

```bash
docker compose up -d --build
```

Esse único comando:

1. sobe o **PostgreSQL + pgvector** (as extensões `vector` e `pg_trgm` são habilitadas automaticamente, e o banco de testes também é criado);
2. roda o serviço **`init`**, uma única vez e protegido por _advisory lock_, para que nunca rode em paralelo:
   - `prisma migrate deploy`;
   - importação do catálogo Scento (idempotente, sem duplicar);
   - cálculo das features derivadas (intensidade estimada e adequação por ocasião);
   - geração dos **embeddings pendentes** (só dos que faltam ou estão desatualizados);
3. sobe o **backend** (NestJS com hot reload) depois que o `init` termina com sucesso;
4. sobe o **frontend** (Vite com hot reload) depois que o backend fica saudável.

A primeira execução leva alguns minutos: instalação de dependências e cerca de 12 chamadas ao OpenRouter para indexar os 1.479 perfumes. As seguintes são rápidas, porque nada é reprocessado sem necessidade.

> Sem `OPENROUTER_API_KEY`, o catálogo é importado normalmente, mas os embeddings ficam pendentes e a API sobe em estado `degraded`. Configure a chave e rode `docker compose run --rm init`.

## Acessos

| Serviço                       | Endereço                         |
| ----------------------------- | -------------------------------- |
| Frontend                      | http://localhost:5173            |
| API                           | http://localhost:3000/api        |
| Swagger (documentação da API) | http://localhost:3000/api/docs   |
| Saúde da API                  | http://localhost:3000/api/health |
| PostgreSQL (apenas loopback)  | `127.0.0.1:55432`                |

## Comandos do dia a dia

Todos rodam dentro dos containers:

```bash
# Migrations (o init já aplica automaticamente)
docker compose exec backend npx prisma migrate deploy

# Reimportar o catálogo (idempotente) e recalcular o que mudou
docker compose exec backend npm run catalog:import

# Recalcular intensidade e adequação por ocasião
docker compose exec backend npm run features:compute

# Gerar embeddings pendentes / ver cobertura / forçar reindexação completa
docker compose exec backend npm run embeddings:sync
docker compose exec backend npm run embeddings:status
docker compose exec backend npm run embeddings:sync -- --force

# Cenários fixos de recomendação para inspecionar o ranking (calibração)
docker compose exec backend npm run eval:recs

# Repetir todo o bootstrap (migrations + importação + features + embeddings)
docker compose run --rm init
```

Para **atualizar o catálogo**, substitua os arquivos em `backend/data/scento/` por uma nova versão do [dataset](https://github.com/Scento-com/perfume-dataset) e rode `npm run catalog:import`. Perfumes novos são inseridos, alterados são atualizados (pelo hash do conteúdo) e nada é duplicado. Os embeddings dos perfumes alterados são refeitos no próximo `embeddings:sync`.

## Logs, parar e reiniciar

```bash
docker compose logs -f backend          # logs estruturados da API (pino)
docker compose logs init                # resultado da última inicialização
docker compose logs -f frontend db      # outros serviços
docker compose ps                       # estado e health checks

docker compose stop                     # para os containers (dados preservados)
docker compose start                    # volta a subir
docker compose restart backend          # reinicia um serviço
docker compose down                     # remove os containers (dados preservados nos volumes)
```

## Persistência e backup

Os dados ficam no volume Docker `perfumes_pgdata`. **Parar, reiniciar ou recriar containers não apaga nada.** Só `docker compose down -v` remove os volumes. Não use esse comando se quiser manter usuários e histórico.

Backup (funciona no PowerShell, no bash e no zsh; no Git Bash do Windows, prefixe os comandos com `MSYS_NO_PATHCONV=1` para que `/tmp` não seja convertido em caminho do Windows):

```bash
mkdir backups
docker compose exec db pg_dump -U perfumes -d perfumes -Fc -f /tmp/perfumes.dump
docker compose cp db:/tmp/perfumes.dump ./backups/perfumes.dump
```

Restauração:

```bash
docker compose cp ./backups/perfumes.dump db:/tmp/perfumes.dump
docker compose exec db pg_restore -U perfumes -d perfumes --clean --if-exists /tmp/perfumes.dump
```

(Troque `perfumes` pelos valores de `POSTGRES_USER` e `POSTGRES_DB`, se forem outros.)

## Produção

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

- Backend e `init` usam a imagem `prod`: build compilado, sem dependências de desenvolvimento, usuário sem privilégios e Swagger desligado.
- O frontend é servido pelo **nginx**, que também faz proxy de `/api` para o backend (mesma origem; cookies `Secure` + `SameSite=strict`).
- **Só o nginx é publicado** (porta `FRONTEND_PROD_PORT`, padrão 8080). Banco e API ficam em redes internas.
- Ajuste `FRONTEND_ORIGIN` para o domínio real e coloque o nginx atrás de HTTPS.

### Deploy em uma VPS

Arquivos prontos em `deploy/`: `.env.production.example`, `Caddyfile.example`, `deploy.sh` e `backup.sh`.

1. Na VPS (Ubuntu, 2 GB de RAM ou mais), instale o Docker com `curl -fsSL https://get.docker.com | sh` e aponte o domínio (registro A) para o IP dela.
2. Clone o repositório e crie o `.env` a partir de `deploy/.env.production.example`, com segredos novos (`openssl rand -base64 48`) e o seu domínio em `FRONTEND_ORIGIN`.
3. Rode `./deploy/deploy.sh`. Ele faz `git pull`, sobe a stack de produção e espera a API responder.
4. Instale o [Caddy](https://caddyserver.com/docs/install), copie `deploy/Caddyfile.example` para `/etc/caddy/Caddyfile` trocando o domínio e rode `sudo systemctl reload caddy`. O HTTPS é emitido sozinho e é obrigatório, porque o cookie de sessão é `Secure`.
5. Libere só SSH e web: `sudo ufw allow 22 && sudo ufw allow 80 && sudo ufw allow 443 && sudo ufw enable`. O nginx fica preso em `127.0.0.1:8080` (`FRONTEND_PROD_PORT`), porque o Docker ignora o `ufw`.
6. Agende o backup diário com `crontab -e`: `0 3 * * * /caminho/do/projeto/deploy/backup.sh`. Os dumps ficam em `backups/` por 14 dias; copie-os para fora da VPS.

`TRUST_PROXY_HOPS=2` informa à API que há dois proxies na frente (Caddy e nginx). Sem isso, todos os usuários aparecem com o mesmo IP e dividem o limite de requisições. Para não gerar os embeddings de novo, restaure um backup existente com os comandos de restauração acima.

## Como a recomendação funciona

### Perfil do usuário

- **Modo 1 (favoritos, de 1 a 3)**: o vetor de busca é o centroide dos embeddings já armazenados dos favoritos (nenhuma chamada externa). As notas recebem peso pela frequência entre os favoritos e pela posição na pirâmide (fundo > coração > saída).
- **Modo 2 (preferências)**: famílias, notas de que gosta, estilos (doce, cítrico, amadeirado…) e intensidade viram um documento no **mesmo formato** dos perfumes, embutido com o **mesmo modelo**. As notas rejeitadas não entram no texto, porque embeddings lidam mal com negação; elas viram **penalidade**.
- Notas que o usuário evita no perfil valem para **todas** as recomendações.

### Ocasião de uso

A base não tem dados de ocasião. Um classificador **determinístico e explicável** (`backend/src/config/occasion.config.ts`) calcula, para cada perfume, um score de 0 a 1 em cada uma das 9 ocasiões. Ele usa só dados reais: tags de caráter, família principal e secundária, estações, período do dia, concentração, famílias das notas (ponderadas pela pirâmide) e intensidade estimada. Cada score guarda os fatores que o explicam ("caráter fresco", "uso de dia"…). Como o cálculo é perfume a perfume, a família sozinha não define a ocasião.

### Ranking híbrido (`backend/src/config/ranking.config.ts`)

| critério                                            | Modo 1   | Modo 2   |
| --------------------------------------------------- | -------- | -------- |
| similaridade vetorial (cosseno, calibrada por modo) | 0,30     | 0,20     |
| notas em comum (ponderadas pela posição)            | 0,20     | 0,20     |
| família principal/secundária                        | 0,10     | 0,15     |
| caráter/acordes                                     | 0,10     | 0,15     |
| **adequação à ocasião**                             | **0,25** | **0,25** |
| intensidade (se informada)                          | 0,05     | 0,05     |
| afinidade com o que o usuário aprovou               | 0,05     | 0,05     |

`score = Σ(peso × valor) / Σ(pesos aplicáveis) − penalidades`. Critérios que não se aplicam saem da conta. As **penalidades** são: notas rejeitadas (maior no coração e no fundo), ocasião claramente inadequada e semelhança muito alta com um perfume reprovado. Abaixo de 0,55 o perfume não é considerado relevante. Com menos de 3 relevantes, a resposta informa que **não há resultados suficientes**, em vez de inventar.

Cada critério é uma classe (`ranking/scorers/`): adicionar um novo (por exemplo, preço, quando houver dados) é criar a classe e dar um peso. A versão do ranking, do classificador e do modelo de embeddings fica gravada em cada recomendação.

### Feedback

"Gostei" puxa as próximas buscas na direção daquele perfume. "Não gostei" o exclui e penaliza os muito parecidos. "Já conheço" o tira das próximas recomendações. Os refinamentos ("mais parecido com este", "mais doce", "mais fresco", "mais intenso", "outra ocasião") geram uma nova recomendação ligada à original. Não há retreinamento automático de modelos.

## IA: embeddings e LLM

- **Embeddings**: `nvidia/nemotron-3.5-embed-8b:free` com 1024 dimensões (parâmetro `dimensions`), validado no OpenRouter. O texto embutido traz só dados olfativos, sem nome nem marca. Cada vetor guarda **modelo, dimensão, versão do template e hash do texto**: trocar `OPENROUTER_EMBEDDING_MODEL` e rodar `embeddings:sync` reindexa tudo, e a busca usa apenas vetores do modelo ativo. Mudar a dimensão exige uma migration (a coluna é `vector(1024)`).
- **LLM**: cadeia de modelos configurável (`OPENROUTER_CHAT_MODELS`), resposta em **JSON Schema estrito** validada com zod, uma tentativa de reparo e fallback para o próximo modelo. Modelos que retornam 429 entram em cooldown (até a meia-noite UTC no limite diário). A reconciliação aceita só ids de candidatos e só notas que o perfume realmente tem. Se tudo falhar, a explicação vem do template.
- **LangSmith** (opcional): com `LANGSMITH_TRACING=true`, as chamadas são rastreadas no projeto configurado. Só dados de perfumes e o perfil anônimo são enviados, sem e-mail nem id de usuário.

## Migrations e pgvector

O schema fica em `backend/prisma/schema.prisma`, e as migrations em `backend/prisma/migrations/`. O índice **HNSW** dos vetores é criado por SQL customizado na migration inicial, porque o Prisma não representa esse tipo de índice. Ao gerar uma nova migration:

```bash
docker compose exec backend npx prisma migrate diff --from-migrations prisma/migrations --to-schema prisma/schema.prisma --script
```

**remova qualquer `DROP INDEX "perfume_embeddings_hnsw_idx"`** que aparecer antes de salvar o arquivo em uma nova pasta de `prisma/migrations/`.

## Testes

```bash
docker compose exec backend npm test            # unitários: ranking, MMR, ocasião, intensidade, validador da LLM...
docker compose exec backend npm run test:int    # integração: API + banco perfumes_test, IA simulada
docker compose exec frontend npm test           # componentes (Vitest + Testing Library)
docker compose exec backend npm run typecheck
docker compose exec frontend npm run typecheck
```

Os testes de integração usam **apenas** o banco `perfumes_test`, recriado a cada execução, e provedores de IA simulados e determinísticos. Eles não consomem cota do OpenRouter.

## Formatação

O código segue uma regra única do Prettier (`.prettierrc.json`: aspas simples, vírgula final, 100 colunas) e do `.editorconfig`:

```bash
docker compose exec backend npm run format         # formata o backend
docker compose exec frontend npm run format        # formata o frontend
docker compose exec backend npm run format:check   # só verifica (útil antes de revisar ou commitar)
docker compose exec frontend npm run format:check
```

A migration inicial (`backend/prisma/migrations/20261201000000_init/migration.sql`) fica de fora de propósito: migrations já aplicadas não devem ser editadas, porque o Prisma guarda o checksum de cada uma no banco.

## Estrutura do projeto

```
docker-compose.yml / .override.yml / .prod.yml
db/init/                      extensões e banco de testes
backend/
  data/scento/                snapshot do dataset (CC BY 4.0) + SOURCE.md
  prisma/                     schema e migrations
  src/config/                 env (zod), pesos do ranking, modelo de ocasião, intensidade
  src/modules/
    auth, users, feedback     contas, perfil, favoritos e feedback
    catalog, catalog-import   busca (pg_trgm), rótulos PT-BR, importação idempotente
    features                  intensidade estimada e classificador de ocasião
    embeddings                documento do perfume, provedor, repositório pgvector, sync
    recommendation            perfis, recuperação híbrida, scorers, ranking, diversidade
    explanation               cliente LLM, prompt, schema, reconciliação, template
  src/cli/                    bootstrap, importação, embeddings, avaliação
  test/                       testes de integração
frontend/
  src/features/               telas: entrada, painel, recomendar, resultados, histórico, perfil
  src/components/             fita (Blotter), autocomplete acessível, seletores
```

## Limitações dos dados e custos

- **Catálogo**: 1.479 perfumes, 160 casas e 420 notas (snapshot de 29/10/2026). Os perfumes mais conhecidos estão bem representados; lançamentos recentes podem faltar.
- **Sem preço, imagem nem projeção/fixação** na base. Os cards usam a fita colorida pela família no lugar de fotos. A **intensidade é estimada** a partir da concentração e do caráter e aparece sempre como "estimada".
- **Gênero**: a base não tem. A interface só mostra "indicado pelo nome" quando o próprio nome traz Homme, Femme, Pour Homme etc. (188 perfumes).
- **Ocasião**: os scores são uma classificação heurística derivada dos dados, não uma verdade de campo. Os pesos ficam em um arquivo de configuração para ajuste.
- **Descrições** em inglês, como na fonte. Nomes de notas, famílias e caráter têm rótulos em português, e a busca aceita os dois idiomas.
- **OpenRouter (plano gratuito)**: 50 requisições por dia e 20 por minuto em modelos `:free`. Esse limite sobe para 1.000 por dia depois de uma compra única de 10 créditos. Modelos gratuitos podem ficar indisponíveis ou sair do ar, e um deles saiu em novembro de 2026: por isso existem a cadeia de fallback, o template e a reindexação. Para economizar cota, o Modo 1 não chama a API na busca, os embeddings de consulta ficam em cache e cada explicação é salva no histórico. Com modelos pagos, indexar o catálogo inteiro custa cerca de US$ 0,002 (`qwen/qwen3-embedding-8b`).
- **Redis não é usado**: o rate limit é em memória (uma réplica), os caches ficam no Postgres e os jobs são comandos únicos. Com várias réplicas da API, passe o throttler para Redis.

## Dados e licença

O catálogo vem do **Scento Perfume Database** (https://www.scento.com/perfume-database), licenciado sob **CC BY 4.0**. A atribuição aparece na interface, na API e no [NOTICE.md](NOTICE.md), com a descrição das alterações feitas.
