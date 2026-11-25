# Running the API with Docker

You only need **Docker** and **Git**. No PHP, Composer or SQLite required.

## First time
```bash
git clone <repo-url>
cd <repo>
cp .env.example .env        # Windows PowerShell: copy .env.example .env
docker compose up --build
```
Wait for `API starting on http://localhost:8000`.

- API base URL: `http://localhost:8000/api/v1`
- Health check: `http://localhost:8000/api/v1/health`
- Seeded user: `test@example.com` / `password` (already verified)

## After pulling new code
```bash
git pull
docker compose up --build
```
Every start **wipes the database**, re-runs all migrations and re-seeds it.
