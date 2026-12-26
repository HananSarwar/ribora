# Ribora

Ask a biology question in your own words, in English or Roman Urdu. Ribora picks
the right bioinformatics tools, shows you the plan, and runs it once you approve.

## Folders

| Folder | What is in it |
|---|---|
| `backend/` | FastAPI server |
| `backend/app/models.py` | Database tables |
| `backend/app/queue.py` | Work waiting for a worker |
| `backend/app/worker.py` | Runs the work in the queue |
| `backend/app/blast_library.py` | Downloads the proteins that BLAST searches |
| `backend/migrations/` | Changes to the tables, in order |
| `frontend/` | React app |
| `Dockerfile` | Builds the backend, and the whole site for hosting |
| `render.yaml` | Settings for Render |

## Run it

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/).

1. Copy `.env.example` to `.env` and change the password.
2. Start everything:

   ```bash
   docker compose up --build
   ```

3. Open <http://localhost:5173/tools/compare> and press **Line them up**. The first
   start takes a few minutes.

These show whether the backend works:

- <http://localhost:8000/health> says the server is running
- <http://localhost:8000/health/db> says the database is connected
- <http://localhost:8000/docs> lists every API endpoint

PostgreSQL keeps the password it was first started with. To change it later, run
`docker compose down -v` first. This deletes the local database.

## The AI

On the Home page people ask a question, and Gemini makes a plan: which proteins to
compare and with which tools. Gemini never writes results. It does not even write
protein IDs: Ribora looks every protein up in UniProt.

This needs a key from [Google AI Studio](https://aistudio.google.com/apikey). Put it
in `.env` as `GEMINI_API_KEY` and start Ribora again. Never commit or share the key.

The free plan of Google allows a few questions per minute and some hundreds per day,
and Google may use the questions to improve its products. Ribora asks for each
question once a month, and `AI_CALLS_PER_DAY` and `AI_CALLS_PER_PERSON` limit the total. To use another model,
add `GEMINI_MODEL` to `.env`.

To try the screens without a key, start Ribora with the practice AI. It gives the same
insulin plan for every question, or searches if the question has a sequence:

```bash
docker compose -f docker-compose.yml -f docker-compose.practice-ai.yml up --build
```

## The protein library

BLAST searches our own copy of Swiss-Prot, the 570,000 proteins of UniProt that experts
checked. At the first start Docker downloads it (about 140 MB) and prepares it, which
takes five to ten minutes. Everything else works meanwhile. To see how far it is:

```bash
docker compose logs blast-library
```

UniProt has a new release about every eight weeks. To get it, stop Ribora, remove the old
library and start again:

```bash
docker compose down
```

```bash
docker volume rm ribora_blast_library
```

## Many people at once

The website only puts work in a queue, which is a table in PostgreSQL. Separate
**workers** take it from there and run the biology tools, so a rush makes people wait
a little instead of stopping the site. If a worker dies, another one goes on with its
work after a minute.

There are two workers. For more:

```bash
docker compose up --scale worker=6
```

A good number is one for each processor core. Each needs up to about 500 MB of memory.

## Compare your own sequences

Open <http://localhost:5173/tools/compare>. Paste sequences with a name above each,
write UniProt IDs such as `P01308`, or mix the two.

Look up any gene or protein at <http://localhost:5173/tools/search>, no account needed.
Tick two or more results to compare them. The browser asks UniProt itself.

To find out what one sequence is, or to find its relatives, open
<http://localhost:5173/tools/similar>.

See any protein in 3D at <http://localhost:5173/tools/3d>, no account needed. The browser
gets the shapes itself from the Protein Data Bank in Europe (PDBe) and AlphaFold DB, and
names from UniProt, so this puts no load on our server.

## Compare the AI with your own run

On the results of an AI plan, press **Do this step myself**, change what you like and run it.
**Compare AI with my run** then shows both side by side, and which one goes in the report.

## Learn

<http://localhost:5173/learn> teaches how a family tree is made, with a question at each
step. <http://localhost:5173/learn/cell> is a cell to turn around, with a quiz. Both work
without an account. Answers are kept in the browser.

## Accounts

Everyone makes an account with an email and a password, and sees only their own
projects. Ribora sends no emails, so it cannot check the address or reset a password by
itself. To give someone who forgot their password a new one:

```bash
docker compose exec backend python -m app.reset_password student@example.com
```

Projects made before there were accounts belong to `demo@example.com`. The same command
gives that account a password too.

## Put it online

The site runs on [Render](https://render.com), with its database on
[Neon](https://neon.com). Both have free plans. One more password protects the
whole site while it is being tested.

1. On Neon, create a project in Singapore. Press **Connect**, turn **Connection
   pooling** off and copy the connection string.
2. On Render, choose **New > Blueprint** and connect this repository. Render reads
   `render.yaml` and asks for two values:
   - `DATABASE_URL`: the connection string from Neon
   - `SITE_PASSWORD`: a new password of at least 12 characters, for your testers
3. Open the address Render shows. The browser asks for a user name and a password.
   Any user name works.

Every push to `main` puts the new version online. On the free plan the site sleeps
after 15 minutes without visitors, and waking up takes about a minute.

## Look at the tables

The tables are created when the backend starts. To list them:

```bash
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" "$POSTGRES_DB" -c "\\dt"'
```

## Change the tables

Edit `backend/app/models.py`, then create a migration from `backend/`, read the
new file, and apply it:

```bash
alembic revision --autogenerate --rev-id 0002 -m "what changed"
alembic upgrade head
```

## Test the frontend

```bash
cd frontend
npm ci
npm test
npm run lint
npm run build
```

## Test the backend

The database must be running (`docker compose up -d db`), and `DATABASE_URL` in
`.env` must have your password. Tests use their own database, `ribora_test`, and
never touch your data.

The tests also need the programs `clustalo` and `fasttree`. On Ubuntu or WSL,
install them with `sudo apt install clustalo fasttree`.

```bash
cd backend
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
pytest
```
