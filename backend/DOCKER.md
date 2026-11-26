# Run the backend with Docker Compose

Docker Compose runs the Laravel API on port 8000, PostgreSQL 16, a queue worker for email notifications, and Mailpit for local email preview. No host PHP or Composer installation is needed.

From this directory, start the stack with:

```powershell
docker compose up -d --build
```

The first start creates a local `.env` file and application key, then runs database migrations. PostgreSQL data is kept in a named Docker volume between restarts.

- API base URL: `http://localhost:8000/api/v1`
- Health check: `http://localhost:8000/api/v1/health`
- Local email inbox: `http://localhost:8025`

Use `docker compose logs -f app queue` to follow the API and email worker logs. After pulling code changes, run `docker compose up -d --build` again. If `composer.lock` changed, refresh the mounted dependencies with `docker compose exec app composer install --no-dev --no-interaction`.

The default database password is intended only for local development. Set `POSTGRES_PASSWORD` before starting the stack if you need a different local password.
