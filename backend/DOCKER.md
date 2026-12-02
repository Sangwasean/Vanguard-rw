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
- The primary `compose.yaml` keeps PostgreSQL on the Docker network. To run SQL locally, use `docker compose exec postgres psql -U vanguard -d vanguard`.
- The queue worker sends one-time email verification links and password reset links to the account email address. Verification links contain a 256-bit random token, expire after `EMAIL_VERIFICATION_TOKEN_EXPIRES` minutes, and can only be used once; the database stores only the token hash. For Gmail, set `MAIL_MAILER=smtp`, `MAIL_SCHEME=smtp`, `MAIL_HOST=smtp.gmail.com`, `MAIL_PORT=587`, and `MAIL_REQUIRE_TLS=true` in the ignored backend `.env`. Set `MAIL_USERNAME` and `MAIL_FROM_ADDRESS` to the Gmail address, `MAIL_PASSWORD` to its app password, and `MAIL_FROM_NAME=Vanguard`. In local Compose, a verification copy is also captured by Mailpit at `http://localhost:8025`.
- For local-only email capture, set `MAIL_MAILER=log`, leave the Mailpit copy enabled, and run the regular Compose stack. Verification and password-reset copies appear in Mailpit at `http://localhost:8025`. If you route the primary mailer to Mailpit directly (`MAIL_MAILER=smtp`, `MAIL_HOST=mailpit`, `MAIL_PORT=1025`, `MAIL_REQUIRE_TLS=false`), set `MAILPIT_COPY_ENABLED=false` to avoid duplicate messages.
- Recreate the API and worker after changing mail settings with `docker compose up -d app queue`.

## After pulling new code
```bash
git pull
docker compose up --build
```
The PostgreSQL database is stored in the `postgres_data` Docker volume. Container restarts apply pending migrations and preserve existing data. The former `sqlite_data` volume is left untouched; it is not copied into PostgreSQL automatically.
