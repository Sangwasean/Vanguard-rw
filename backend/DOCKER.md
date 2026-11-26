# Running the API with Docker

You only need **Docker** and **Git**. No PHP, Composer or SQLite required.
The Compose stack includes PostgreSQL 18; the API connects to it over the private Docker network and the database is persisted in a named volume.

## First time
```bash
git clone <repo-url>
cd <repo>
cp .env.example .env        # Windows PowerShell: copy .env.example .env
docker compose up --build
```

The first start creates a local `.env` file and application key, then runs database migrations. PostgreSQL data is kept in a named Docker volume between restarts.

- API base URL: `http://localhost:8000/api/v1`
- Health check: `http://localhost:8000/api/v1/health`
- OpenAPI UI: `http://localhost:8000/docs/api`
- OpenAPI JSON: `http://localhost:8000/docs/api.json`
- Scramble restricts the docs UI to the `local` environment by default.
- PostgreSQL is available to local database tools at `localhost:5432` (database/user `vanguard`; the default password is for local development only).
- The database starts empty. Register through `POST /api/v1/auth/register`; verification mail is written to the Laravel log (`docker compose logs app`).

## After pulling new code
```bash
git pull
docker compose up --build
```
The PostgreSQL database is stored in the `postgres_data` Docker volume. Container restarts apply pending migrations and preserve existing data. The former `sqlite_data` volume is left untouched; it is not copied into PostgreSQL automatically.
