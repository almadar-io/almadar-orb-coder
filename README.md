# Orb Coder

Name a `.lolo` file and say what it should do. Orb Coder hands the request to a coding agent that writes the program, runs `orb validate` on it, and keeps fixing it until the check reports 0 errors and 0 warnings. Every run is kept with its request, its outcome and the file's final text.

Orb Coder is a `.lolo` program run by [Orb](https://orb.almadar.io), and so is the agent inside it. This repo runs it on your own machine, with your own model. Your account and runs live in a Postgres database inside Docker, the files it writes land in `./workspace` on your disk (one folder per account), and every model call goes to the model server you choose.

## How a run works

1. You name a file (`notes.lolo`, no folders) and describe what you want.
2. The coding router ([`coder-coding-router`](lolo/studio/atoms/coder-coding-router.lolo)) asks the model whether this is a new program or a change to one, and picks example programs and behaviors to reuse.
3. The coding agent ([`coder-coding-agent`](lolo/studio/atoms/coder-coding-agent.lolo)) writes the file with its tools (write, edit, search and read files, look up behaviors, `orb reference`), runs `orb validate --deny-warnings`, and repairs one issue per turn until the file validates or the repair budget runs out.
4. The run's row gets the outcome (`valid` or `failed`), the agent's answer and the file's text.

The agent can only write `.lolo` files, and the only commands it may run are `orb validate` and `orb reference`.

## Install

You need [Docker](https://docs.docker.com/get-docker/) (Docker Desktop, Colima or Docker Engine) and [Node 22](https://nodejs.org).

```bash
git clone https://github.com/almadar-io/almadar-orb-coder.git orb-coder
cd orb-coder
node scripts/setup.mjs
```

`setup.mjs` writes `.env` with fresh secrets (a database password, a password pepper and the sign-in signing key) and puts the signing key's public half into `lolo/coder/organisms/coder-auth.lolo`, so that file shows as changed in git. It is a public key, so committing it leaks nothing. Run `setup.mjs` once: it keeps an existing `.env`.

The built app is checked in under `dist/`. Build the image once:

```bash
docker compose build
```

## Run it

Orb Coder needs a model server that serves a chat model named `coder`. Models of about 30B parameters that are good at tool calls work well.

### With your own model server (recommended)

The server must speak the OpenAI API (`/v1/chat/completions`), listen on port **11434**, and serve the chat model under the name `coder`.

| Server | How |
|---|---|
| Ollama | `ollama serve` (port 11434 by default), then `ollama cp <chat model> coder` |
| llama.cpp (`llama-server`) | Router mode with a presets file whose `[coder]` section has `model = <chat .gguf>` and `jinja = true`; start it with `llama-server --models-preset presets.ini --port 11434` |
| LM Studio | `lms server start --port 11434`, then `lms load <chat model> --identifier coder` |

The containers cannot use `localhost`; they reach your computer at its address on the Docker network:

```bash
docker run --rm alpine getent hosts host.docker.internal
```

Put that address in `.env` as `LLM_HOST=<address>`. It must be an IP address: a host name is refused unless it is a public one.

Then start it:

```bash
docker compose up -d
```

### With the bundled Ollama

```bash
docker compose --profile ollama up -d
docker compose exec ollama ollama pull qwen3:8b
docker compose exec ollama ollama cp qwen3:8b coder
```

It runs on the CPU, so runs are slow; a small model also fails more requests.

### Behavior search

Before writing, the agent searches the installed behaviors by meaning, which needs an embedding model. Either run an OpenAI-compatible local model server on this machine (llama-server, or LM Studio) with an embedding model loaded (port 1234) and set `LMSTUDIO_HOST` to the address above and `LMSTUDIO_EMBEDDING_MODEL` to the model's name, or set `EMBEDDING_PROVIDER=openrouter` and `OPEN_ROUTER_API_KEY`.

### Sign up and start

Open http://localhost:3000, sign up with an email and a password of at least 6 characters, and ask for a program. The file appears in `workspace/<your account id>/`.

## Configure

| Variable | What it is |
|---|---|
| `LLM_HOST` | Your model server's IP address (port 11434 is fixed). `10.250.80.5` is the bundled Ollama. |
| `EMBEDDING_PROVIDER`, `LMSTUDIO_HOST`, `LMSTUDIO_EMBEDDING_MODEL`, `EMBEDDING_MODEL`, `OPEN_ROUTER_API_KEY` | Behavior search's embeddings (see above). |
| `POSTGRES_PASSWORD` | The database password. The database keeps the one it was created with, so set it before the first start. |
| `AUTH_PASSWORD_SALT` | The pepper mixed into every stored password. Changing it makes every existing password stop working. |
| `AUTH_ISSUER_SIGNING_KEY` | The key that signs sign-in sessions. Its public half in `coder-auth.lolo` must match it, so replace both together: delete `.env` and run `setup.mjs` again. |

Fixed in the program, changed by editing it:

- **Addresses.** Orb Coder is served at `http://localhost:3000` and its sign-in at `http://localhost:3001` (`origin` in `coder.lolo`; `issuer` and the app's `origins` in `coder-auth.lolo`; `OIDC_ISSUER_URL` and the ports in `docker-compose.yml`).
- **The model server's port (11434) and the model name (`coder`)**, in `lolo/coder/organisms/coder.lolo`.
- **The workspace folder and the repair budget** (`workspaceDir`, `maxRepairs`), in [`coder-workbench.lolo`](lolo/coder/atoms/coder-workbench.lolo).

## What runs

| Service | Address | What it is |
|---|---|---|
| `coder` | http://localhost:3000 | Orb Coder: [`lolo/coder/organisms/coder.lolo`](lolo/coder/organisms/coder.lolo) |
| `issuer` + `coder-auth` | http://localhost:3001 | Sign-in with email and password: [`lolo/coder/organisms/coder-auth.lolo`](lolo/coder/organisms/coder-auth.lolo) |
| `postgres` | inside Docker only | Your accounts and runs |
| `ollama` | inside Docker only | Only with `--profile ollama` |

`docker compose down` stops it and keeps your data. `docker compose down -v` deletes the database too; `./workspace` stays.

## Change it

- [`lolo/coder/atoms/coder-workbench.lolo`](lolo/coder/atoms/coder-workbench.lolo): the page, the runs and the hand-off to the router.
- [`lolo/coder/organisms/std-coder.lolo`](lolo/coder/organisms/std-coder.lolo): the whole app (the workbench, the router and the agent), with the model at `127.0.0.1:1234`. `coder.lolo` composes it and points the model calls at `LLM_HOST`.
- [`lolo/studio/`](lolo/studio), [`lolo/examples/`](lolo/examples) and [`lolo/evals/`](lolo/evals): the coding agent, the router, the example programs the router picks from, and the evals that measure them. They are copies of the Almadar behaviors, refreshed with `npm run sync` inside the Almadar monorepo (it runs the monorepo's `scripts/sync-public-repo.mjs` with the `orb.sync` list in `package.json`).

After an edit:

```bash
npm install
npx orb validate lolo/coder/organisms/coder.lolo --deny-warnings
npm run build
docker compose build
docker compose up -d
```

### Evals

`lolo/evals/` holds the coding agent's evals: the creator and fixer suites and the router suites (`coder-eval-router*.lolo`), with their briefs and starting files in `lolo/evals/cases/`. Each case runs the real agent against the model and records whether the file validated, the model calls and the tokens. Run one against LM Studio on `127.0.0.1:1234`:

```bash
AGENT_EVALS_CASES=lolo/evals/cases npx orb run lolo/evals/coder-eval-router.lolo
```

Learn the language at [orb.almadar.io](https://orb.almadar.io).

## License

[FSL-1.1-ALv2](LICENSE): use it, change it and run it for anything except a competing commercial product; each release becomes Apache 2.0 two years later.
