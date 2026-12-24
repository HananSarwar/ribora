# Ribora

Ask a biology question in your own words, in English or Roman Urdu. Ribora picks
the right bioinformatics tools, shows you the plan, and runs it once you approve.

## Folders

| Folder | What is in it |
|---|---|
| `backend/` | FastAPI server |
| `database/` | PostgreSQL schema (step 2) |
| `frontend/` | React app (later) |

## Run it

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/).

1. Copy `.env.example` to `.env` and change the password.
2. Start everything:

   ```bash
   docker compose up --build
   ```

3. Open these in the browser:
   - <http://localhost:8000/health> says the server is running
   - <http://localhost:8000/health/db> says the database is connected
   - <http://localhost:8000/docs> lists every API endpoint

PostgreSQL keeps the password it was first started with. To change it later, run
`docker compose down -v` first. This deletes the local database.

## Test the backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
pytest
```
