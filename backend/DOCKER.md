# Running the API with Docker

You only need **Docker** and **Git**. No PHP, Composer or SQLite required.
The Compose stack starts the Next.js frontend, Laravel API, PostgreSQL 16, a queue worker and Mailpit. The database is persisted in a named Docker volume.

## First time
```bash
cd backend
```

Windows PowerShell:
```powershell
Copy-Item .env.example .env
docker compose up -d --build
```

macOS/Linux:
```bash
cp .env.example .env
docker compose up -d --build
```

The first build may take several minutes. The API applies pending migrations when it starts. The frontend is built with `NEXT_PUBLIC_API_URL=http://localhost:8000`; the browser uses that address to reach the API. PostgreSQL data remains in the Compose `vanguard_pgdata` volume between restarts.

- Frontend: `http://localhost:3000`
- API base URL: `http://localhost:8000/api/v1`
- Health check: `http://localhost:8000/api/v1/health`
- Mailpit: `http://localhost:8025`
- OpenAPI UI: `http://localhost:8000/docs/api`
- OpenAPI JSON: `http://localhost:8000/docs/api.json`
- Scramble restricts the docs UI to the `local` environment by default.
- The primary `compose.yaml` keeps PostgreSQL on the Docker network. To run SQL locally, use `docker compose exec postgres psql -U vanguard -d vanguard`.
- The queue worker sends one-time email verification links and password reset links to the account email address. Verification links contain a 256-bit random token, expire after `EMAIL_VERIFICATION_TOKEN_EXPIRES` minutes, and can only be used once; the database stores only the token hash. For Gmail, set `MAIL_MAILER=smtp`, `MAIL_SCHEME=smtp`, `MAIL_HOST=smtp.gmail.com`, `MAIL_PORT=587`, and `MAIL_REQUIRE_TLS=true` in the ignored backend `.env`. Set `MAIL_USERNAME` and `MAIL_FROM_ADDRESS` to the Gmail address, `MAIL_PASSWORD` to its app password, and `MAIL_FROM_NAME=Vanguard`. In local Compose, a verification copy is also captured by Mailpit at `http://localhost:8025`.
- For local-only email capture, set `MAIL_MAILER=log`, leave the Mailpit copy enabled, and run the regular Compose stack. Verification and password-reset copies appear in Mailpit at `http://localhost:8025`. If you route the primary mailer to Mailpit directly (`MAIL_MAILER=smtp`, `MAIL_HOST=mailpit`, `MAIL_PORT=1025`, `MAIL_REQUIRE_TLS=false`), set `MAILPIT_COPY_ENABLED=false` to avoid duplicate messages.
- Recreate the API and worker after changing mail settings with `docker compose up -d app queue`.

## After pulling new code or changing frontend settings
```bash
docker compose up -d --build
```

This rebuilds the frontend and API images, restarts the services, applies pending migrations and keeps the PostgreSQL volume. Do not add `-v` to `docker compose down` unless you intend to remove the database volume.

## Troubleshooting

- If Docker reports it cannot connect to `dockerDesktopLinuxEngine`, start Docker Desktop and wait for its engine to become ready, then retry the Compose command.
- See service output with `docker compose logs -f frontend app queue`.
- Stop the stack without deleting the database with `docker compose down`.
