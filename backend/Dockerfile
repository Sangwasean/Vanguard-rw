FROM php:8.3-cli-alpine

# Official PHP images already ship pdo_sqlite, mbstring, tokenizer, ctype, fileinfo...
RUN apk add --no-cache git unzip

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html

# Install dependencies first so Docker can cache this layer
COPY composer.json composer.lock* ./
RUN composer install --no-dev --no-scripts --no-autoload --prefer-dist --no-interaction

# Copy the app and build the optimized autoloader
COPY . .
RUN composer dump-autoload --optimize --no-dev --no-scripts \
    && mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
    && chmod -R 777 storage bootstrap/cache

# Entrypoint (strip Windows line endings just in case)
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN sed -i 's/\r$//' /usr/local/bin/entrypoint.sh && chmod +x /usr/local/bin/entrypoint.sh

ENV PHP_CLI_SERVER_WORKERS=4
EXPOSE 8000

ENTRYPOINT ["entrypoint.sh"]
