# "backend" is the API alone, for docker-compose.yml.
# The last stage is the whole site in one image, for hosting services such as Render.

FROM python:3.13-slim AS backend

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /code

# Biology tools the app runs itself.
RUN apt-get update \
    && apt-get install -y --no-install-recommends clustalo fasttree mafft ncbi-blast+ \
    && rm -rf /var/lib/apt/lists/*

COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/alembic.ini .
COPY backend/migrations ./migrations
COPY backend/app ./app

# The folder for the protein library. A new Docker volume copies its owner.
RUN useradd --no-create-home ribora && mkdir /blast && chown ribora /blast
USER ribora


FROM node:22-alpine AS website

WORKDIR /code
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend ./
RUN npm run build


FROM backend

COPY --from=website /code/dist ./website

# The real website has https. The login cookie must never travel without it.
ENV HTTPS_ONLY=true

# Update the tables, then start the site and one worker, which restarts if it ever stops.
# Hosting services set PORT. WEB_CONCURRENCY is the number of server processes.
CMD ["sh", "-c", "alembic upgrade head && (while true; do python -m app.worker; sleep 1; done &) && exec uvicorn --factory app.site:start --host 0.0.0.0 --port ${PORT:-8000} --workers ${WEB_CONCURRENCY:-1}"]
