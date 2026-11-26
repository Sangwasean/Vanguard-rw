# API Error Handling

This document explains how our API reports errors, and lists **every error `code` the frontend can receive**.


**Who is this for?**
- **Frontend developers:** what to expect from the API when something goes wrong, and what to do about it.
- **Backend developers:** how errors are produced, and how to add a new one.
- **AI assistants:** a precise reference of codes, statuses and meanings. Use it to check that a thrown exception maps to the right `status` and `code`.

---

## 1. The idea in one minute

Every error from the API (any request to `/api/*`, or any request that sends `Accept: application/json`) comes back as **JSON in the same shape**. No HTML error pages.

Think of it like a delivery receipt. Whatever goes wrong, you always get the same slip with the same boxes:

- `status` says which kind of problem it is (the HTTP number).
- `code` says exactly which problem it is (a fixed string you can write `if` statements against).
- `detail` is a human-readable sentence.

> **Golden rule for the frontend:** decide what to do using **`code`**. Do not parse `detail` text. The wording of `detail` may change, but `code` values stay stable.

---

## 2. Response format

Errors use the `application/problem+json` content type and always include these fields:

```json
{
  "timestamp": "2026-11-23T10:15:30+00:00",
  "status": 403,
  "title": "Forbidden",
  "detail": "Your email address is not verified.",
  "code": "EMAIL_NOT_VERIFIED"
}
```

| Field | Type | Meaning |
|---|---|---|
| `timestamp` | string | When the error happened. UTC, ISO 8601. |
| `status` | number | The HTTP status code. It is also the real status of the response. |
| `title` | string | The standard HTTP reason phrase for the status (for example `Forbidden`). Do not rely on the exact text. |
| `detail` | string | A readable explanation of this specific error. Safe to show to the user for most codes (see section 6). |
| `code` | string | The stable machine-readable error code. **Use this for logic.** |

Some errors add **extra fields** next to these. The extras can never overwrite the five fields above.

| Extra field | Appears on | Meaning |
|---|---|---|
| `errors` | `VALIDATION_FAILED` | An object: field name to a list of messages. |
| `debug` | 5xx errors, only when `APP_DEBUG=true` | Developer info about the exception. **Never present in production.** |

Some responses also carry useful **headers**, for example `Retry-After` on a 429 or `Allow` on a 405. The handler keeps them.

### Validation error example

```json
{
  "timestamp": "2026-11-23T10:15:30+00:00",
  "status": 422,
  "title": "Unprocessable Content",
  "detail": "One or more fields contain invalid data",
  "code": "VALIDATION_FAILED",
  "errors": {
    "email": ["The email field is required."],
    "password": ["The password field must be at least 8 characters."]
  }
}
```

Show each message next to its field using the keys in `errors`.

### Debug example (development only)

```json
{
  "status": 500,
  "code": "INTERNAL_SERVER_ERROR",
  "debug": {
    "exception": "ErrorException",
    "message": "Undefined variable $user",
    "thrown_at": "app/Services/AuthService.php:42",
    "app_trace": ["app/Services/AuthService.php:42 in App\\Services\\AuthService::login()"]
  }
}
```

---

## 3. Error code reference

### 3.1 Application errors (our custom exceptions)

These are thrown on purpose by our own code. Each one is a class in `app/Exceptions`.

| `code` | Status | Exception class | Default `detail` | What it means | Frontend should |
|---|---|---|---|---|---|
| `INVALID_CREDENTIALS` | 401 | `InvalidCredentialsException` | Invalid email or password. | Email or password is wrong at login. | Show the message on the login form. Do not say which one was wrong. |
| `EMAIL_NOT_VERIFIED` | 403 | `EmailNotVerifiedException` | Your email address is not verified. | The account exists and the login details are right, but the email is not confirmed yet. | Show "Please verify your email" with a resend option. Do not log the user out. |
| `INVALID_VERIFICATION_TOKEN` | 422 | `EmailVerificationException` | This verification link is invalid, expired, or already used. Request a new link to continue. | The one-time verification link is malformed, expired, or already consumed. | Offer to send a fresh verification link. |
| `INVALID_RESET_TOKEN` | 422 | `PasswordResetException` | The password reset link is invalid or has expired. | The password reset link or token cannot be used. | Tell the user to request a new reset link. |
| `RESOURCE_NOT_FOUND` | 404 | `ResourceNotFoundException` | This resource was not found. | A specific record was not found. Also returned when a route-bound model is missing (see below). | Show a "not found" view for that item. |

**`RESOURCE_NOT_FOUND` has two sources:**
1. Code throws `ResourceNotFoundException`. The `detail` is whatever message was passed in.
2. A route-bound model is missing, for example `GET /api/users/999`. The `detail` is built from the model name: `This user resource was not found.`

### 3.2 Errors produced by the exception handler

Thrown by Laravel or its packages, converted into our format by `ApiExceptionHandler`.

| `code` | Status | `detail` | What it means | Frontend should |
|---|---|---|---|---|
| `VALIDATION_FAILED` | 422 | One or more fields contain invalid data | Request data failed validation. The `errors` field has the details. | Show the messages under each field. |
| `AUTHENTICATION_REQUIRED` | 401 | Authentication is required to access this resource. | No token, or the token is invalid. | Send the user to login. |
| `TOKEN_EXPIRED` | 401 | Your access token has expired. Please refresh your session. | The token was valid but has expired. | Refresh the session or token if you support it. Otherwise, send the user to login. |
| `INTERNAL_SERVER_ERROR` | 500 | An unexpected error occurred. Please try again later. | An unhandled error on the server. Not the user's fault. | Show a generic "something went wrong" message. Offer a retry. |

**How 401 is decided:** when authentication fails, the handler looks at the bearer token. If the token exists and its `expires_at` date has passed, the code is `TOKEN_EXPIRED`. In every other case it is `AUTHENTICATION_REQUIRED`.

### 3.3 Generic HTTP errors (status-to-code table)

Any other HTTP error is mapped to a fixed code and message, so every status code has a predictable string. Use this table to look up what the frontend receives for each status.

| Status | `code` | `detail` | Typical cause | Frontend should |
|---|---|---|---|---|
| 400 | `BAD_REQUEST` | The request could not be understood. | Malformed request. | Treat as a client bug. Log it. |
| 401 | `AUTHENTICATION_REQUIRED` | Valid authentication credentials are required. | Authentication failed through the generic path. | Send the user to login. |
| 403 | `FORBIDDEN` | You are not allowed to perform this action. | The user is logged in but lacks permission (policies or gates land here). | Show a "no permission" message. |
| 404 | `NOT_FOUND` | The requested resource could not be found. | Unknown URL or route. | Show a not-found view. Check the URL. |
| 405 | `METHOD_NOT_ALLOWED` | This HTTP method is not supported for this endpoint. | Wrong HTTP verb (for example GET on a POST route). The `Allow` header lists valid methods. | Treat as a client bug. |
| 406 | `NOT_ACCEPTABLE` | The requested response format is not available. | The `Accept` header asks for a format the API cannot give. | Send `Accept: application/json`. |
| 408 | `REQUEST_TIMEOUT` | The request could not be completed in time. | The request took too long. | Offer a retry. |
| 409 | `CONFLICT` | The request conflicts with the current resource state. | For example, the data was changed by someone else. | Reload the data and let the user try again. |
| 410 | `RESOURCE_GONE` | The requested resource is no longer available. | Removed on purpose, permanently. | Show a "no longer available" view. |
| 413 | `PAYLOAD_TOO_LARGE` | The request payload exceeds the allowed size. | Upload or body too big. | Tell the user to send something smaller. |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | The request content type is not supported. | Wrong `Content-Type`. | Send `Content-Type: application/json`, or the correct type for uploads. |
| 416 | `RANGE_NOT_SATISFIABLE` | The requested range cannot be satisfied. | Invalid byte range on a file request. | Treat as a client bug. |
| 419 | `CSRF_TOKEN_MISMATCH` | The request could not be verified. Refresh your security token and try again. | CSRF check failed. Mostly relevant for cookie or session requests, not bearer-token APIs. | Refresh the CSRF token and retry. |
| 422 | `UNPROCESSABLE_CONTENT` | The request contains data that cannot be processed. | Data was understood but cannot be processed, and it is not a normal validation error. | Show the `detail`. |
| 423 | `RESOURCE_LOCKED` | The requested resource is currently locked. | Locked by another process or user. | Try again later. |
| 425 | `TOO_EARLY` | The request cannot be processed yet. | Sent too early. | Retry after a short delay. |
| 428 | `PRECONDITION_REQUIRED` | The request is missing a required precondition. | A required condition (such as a version header) was not sent. | Treat as a client bug. |
| 429 | `TOO_MANY_REQUESTS` | Too many requests. Please try again later. | Rate limit hit. The `Retry-After` header says how long to wait. | Wait for `Retry-After`, then retry. Disable the button meanwhile. |
| 431 | `REQUEST_HEADERS_TOO_LARGE` | The request headers are too large. | Headers or cookies too big. | Treat as a client bug. |
| 500 | `INTERNAL_SERVER_ERROR` | An unexpected error occurred. Please try again later. | Server error. | Show a generic error. Offer a retry. |
| 501 | `NOT_IMPLEMENTED` | This operation is not supported by the server. | Feature not built. | Treat as a bug. |
| 502 | `BAD_GATEWAY` | An upstream service returned an invalid response. | A service we depend on failed. | Show a generic error. Retry later. |
| 503 | `SERVICE_UNAVAILABLE` | The service is temporarily unavailable. Please try again later. | Maintenance or overload. | Retry later. |
| 504 | `GATEWAY_TIMEOUT` | An upstream service did not respond in time. | A service we depend on was too slow. | Retry later. |
| any other | `HTTP_ERROR` | The request could not be completed. | A status code not listed above. | Handle by `status`. Show a generic message. |

> Important: `AUTHENTICATION_REQUIRED` (401), `RESOURCE_NOT_FOUND` (404) and `INTERNAL_SERVER_ERROR` (500) can come from more than one place in the code. The `code` is the same, but the exact `detail` text can differ. This is why the frontend should branch on `code`, not on `detail`.

---

## 4. Quick lookup by `code`

Every code the API can send, in one place:

| `code` | Status |
|---|---|
| `INVALID_CREDENTIALS` | 401 |
| `AUTHENTICATION_REQUIRED` | 401 |
| `TOKEN_EXPIRED` | 401 |
| `EMAIL_NOT_VERIFIED` | 403 |
| `FORBIDDEN` | 403 |
| `RESOURCE_NOT_FOUND` | 404 |
| `NOT_FOUND` | 404 |
| `VALIDATION_FAILED` | 422 |
| `INVALID_VERIFICATION_TOKEN` | 422 |
| `INVALID_RESET_TOKEN` | 422 |
| `UNPROCESSABLE_CONTENT` | 422 |
| `BAD_REQUEST` | 400 |
| `METHOD_NOT_ALLOWED` | 405 |
| `NOT_ACCEPTABLE` | 406 |
| `REQUEST_TIMEOUT` | 408 |
| `CONFLICT` | 409 |
| `RESOURCE_GONE` | 410 |
| `PAYLOAD_TOO_LARGE` | 413 |
| `UNSUPPORTED_MEDIA_TYPE` | 415 |
| `RANGE_NOT_SATISFIABLE` | 416 |
| `CSRF_TOKEN_MISMATCH` | 419 |
| `RESOURCE_LOCKED` | 423 |
| `TOO_EARLY` | 425 |
| `PRECONDITION_REQUIRED` | 428 |
| `TOO_MANY_REQUESTS` | 429 |
| `REQUEST_HEADERS_TOO_LARGE` | 431 |
| `INTERNAL_SERVER_ERROR` | 500 |
| `NOT_IMPLEMENTED` | 501 |
| `BAD_GATEWAY` | 502 |
| `SERVICE_UNAVAILABLE` | 503 |
| `GATEWAY_TIMEOUT` | 504 |
| `HTTP_ERROR` | any other |

---

## 5. Frontend guide

A simple way to handle errors in one central place (for example, an HTTP interceptor):

```js
// Pseudocode
function handleApiError(error) {
  const { status, code, detail, errors } = error.response.data;

  switch (code) {
    case 'VALIDATION_FAILED':
      return showFieldErrors(errors);            // messages under each input
    case 'TOKEN_EXPIRED':
      return refreshSessionOrGoToLogin();
    case 'AUTHENTICATION_REQUIRED':
      return goToLogin();
    case 'EMAIL_NOT_VERIFIED':
      return showVerifyEmailPrompt();            // with a "resend" button
    case 'TOO_MANY_REQUESTS':
      return waitAndRetry(error.response.headers['retry-after']);
  }

  if (status >= 500) return showGenericError(); // never show raw server text
  return showMessage(detail);                    // fallback for everything else
}
```

Tips:
- **Always have a fallback.** New codes may be added later. If you do not recognise a `code`, fall back to the `status` number.
- **Do not show `detail` for 5xx errors.** Show your own friendly message instead.
- **Never depend on `debug`.** It only exists when the server runs in debug mode.
- **Send `Accept: application/json`** on every request, so errors always come back as JSON.

---

## 6. Backend guide

### How it works (the flow)

1. Something goes wrong: a validation failure, a missing record, a thrown exception.
2. Laravel hands the exception to `ApiExceptionHandler` (registered in `bootstrap/app.php`).
3. The handler picks the first matching rule below, in order:

| Order | Catches | Produces |
|---|---|---|
| 1 | `ValidationException` | `VALIDATION_FAILED` (422) with `errors` |
| 2 | `ApiException` (our custom ones) | The exception's own `status` and `code` |
| 3 | `AuthenticationException` | `TOKEN_EXPIRED` or `AUTHENTICATION_REQUIRED` (401) |
| 4 | `HttpResponseException` | The response it carries, unchanged |
| 5 | `NotFoundHttpException` caused by a missing model | `RESOURCE_NOT_FOUND` (404) |
| 6 | Any HTTP exception | The code from the table in section 3.3 |
| 7 | Anything else | `INTERNAL_SERVER_ERROR` (500) |

4. `ApiErrorResponse::make()` builds the JSON in the standard shape.

The handler only formats errors for API requests (a path under `api/*`, or a request that expects JSON). Other requests go through Laravel's normal handling.

### Adding a new error

Create a class that extends `ApiException` and give it a status and a code:

```php
<?php

namespace App\Exceptions;

use App\Exceptions\utils\ApiException;

class AccountSuspendedException extends ApiException
{
    public function __construct()
    {
        parent::__construct('Your account has been suspended.');
    }

    public function status(): int
    {
        return 403;
    }

    public function errorCode(): string
    {
        return 'ACCOUNT_SUSPENDED';
    }
}
```

Then throw it from anywhere: `throw new AccountSuspendedException();`

After adding one, **update this document** (section 3.1 and the quick lookup in section 4) so the frontend knows the new code.

### Rules for choosing `status`

| Situation | Use |
|---|---|
| Not logged in, or bad credentials or token | 401 |
| Logged in, but not allowed to do this | 403 |
| The thing does not exist | 404 |
| Request data is wrong or cannot be used | 422 |
| State conflict with existing data | 409 |

### Rules for naming `code`

- `UPPER_SNAKE_CASE`, describing the problem (`INVALID_RESET_TOKEN`), not the class name.
- One code per distinct problem the frontend needs to react to.
- Never rename or remove a code that the frontend already uses.

### Logging

Custom exceptions (`ApiException`) with a status **below 500** are not written to the log, because they are expected cases (wrong password, expired link). Everything else is reported normally.

### Good to know

- **`verified` middleware:** Laravel's built-in `verified` middleware throws a plain 403, which this handler turns into the generic `FORBIDDEN` code. To return `EMAIL_NOT_VERIFIED`, throw `EmailNotVerifiedException` instead.
- **Extra fields:** a custom exception can add extra response fields by overriding `extensions()`. Fields named `timestamp`, `status`, `title`, `detail` or `code` are ignored so they cannot overwrite the standard ones.
- **Debug info:** `ErrorDebug` adds `debug` to 5xx responses only when `APP_DEBUG=true`. Keep it `false` in production.

---

## 7. Files involved

| File | Role |
|---|---|
| `app/Exceptions/utils/ApiException.php` | Base class every custom exception extends (`status()`, `errorCode()`, `extensions()`). |
| `app/Exceptions/utils/ApiExceptionHandler.php` | Catches exceptions and converts them to the standard format. |
| `app/Exceptions/utils/ApiErrorResponse.php` | Builds the JSON response body. |
| `app/Exceptions/utils/ErrorDebug.php` | Builds the `debug` block for development. |
| `app/Exceptions/*Exception.php` | The custom exceptions listed in section 3.1. |
