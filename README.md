# Ribora

Ask a biology question in your own words, in English or Roman Urdu. Ribora picks
the right bioinformatics tools, shows you the plan, and runs it once you approve.

## Folders

| Folder | What is in it |
|---|---|
| `backend/` | FastAPI server |
| `backend/app/models.py` | Database tables |
| `backend/migrations/` | Changes to the tables, in order |
| `frontend/` | React app |

## Run it

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/).

1. Copy `.env.example` to `.env` and change the password.
2. Start everything:

   ```bash
   docker compose up --build
   ```

3. Open <http://localhost:5173> and press **Run the example**. The first start takes
   a few minutes.

These show whether the backend works:

- <http://localhost:8000/health> says the server is running
- <http://localhost:8000/health/db> says the database is connected
- <http://localhost:8000/docs> lists every API endpoint

PostgreSQL keeps the password it was first started with. To change it later, run
`docker compose down -v` first. This deletes the local database.

## Compare other proteins

There is no screen for this yet. Open <http://localhost:8000/docs>, then:

1. `POST /projects` with a title. Copy the `id` from the answer.
2. `POST /projects/{project_id}/sequences/uniprot` with that id and
   `{"accession": "P01308"}`, which is human insulin.
3. Do the same for `P01315` (pig) and `P01317` (cow). Copy the `id` of each sequence.
4. `POST /projects/{project_id}/alignments` with
   `{"sequence_ids": ["human id", "pig id", "cow id"]}` lines them up. The first
   one comes out on top. Copy the `id` of the run.
5. `POST /projects/{project_id}/trees` with `{"alignment_run_id": "run id"}` draws
   the tree.
6. Open the project from <http://localhost:5173>.

There is no login yet: everyone shares one demo user. Do not put this version online.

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
