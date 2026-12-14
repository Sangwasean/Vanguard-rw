#!/bin/sh
set -eu

cd /var/www/html

# The project is bind-mounted in the development Compose setup, so Laravel's
# package manifests can come from the host machine and reference dev-only
# providers that are not installed in the production-style image.
rm -f bootstrap/cache/packages.php bootstrap/cache/services.php
echo "[entrypoint] Discovering installed Laravel packages ..."
php artisan package:discover --ansi

# 1. APP_KEY: generate a throwaway one if .env left it empty
if [ -z "${APP_KEY:-}" ]; then
    export APP_KEY="base64:$(head -c 32 /dev/urandom | base64)"
    echo "[entrypoint] APP_KEY was empty, generated a temporary one."
fi

# 2. Create a SQLite file only when SQLite is configured.
if [ "${DB_CONNECTION:-sqlite}" = "sqlite" ]; then
    DB_FILE="${DB_DATABASE:-/data/database.sqlite}"
    mkdir -p "$(dirname "$DB_FILE")"
    touch "$DB_FILE"
    echo "[entrypoint] SQLite database: $DB_FILE"
else
    echo "[entrypoint] Database connection: ${DB_CONNECTION}"
fi

# 3. Apply pending migrations without deleting existing application data
echo "[entrypoint] Applying database migrations ..."
php artisan migrate --force

exec "$@"
