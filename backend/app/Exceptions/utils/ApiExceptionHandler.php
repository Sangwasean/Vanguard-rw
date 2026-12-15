<?php

namespace App\Exceptions\utils;

use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Throwable;

final class ApiExceptionHandler
{
    /**
     * Register all API exception handling behavior.
     */
    public function register(Exceptions $exceptions): void
    {
        $this->registerJsonRendering($exceptions);

        $this->registerReporting($exceptions);

        $this->registerValidationHandler($exceptions);

        $this->registerCustomExceptionHandler($exceptions);

        $this->registerAuthenticationHandler($exceptions);

        $this->registerHttpResponseHandler($exceptions);

        $this->registerModelNotFoundHandler($exceptions);

        $this->registerHttpExceptionHandler($exceptions);

        $this->registerFallbackHandler($exceptions);
    }

    /**
     * Determine whether the request should receive API error responses.
     */
    private function isApiRequest(Request $request): bool
    {
        return $request->is('api', 'api/*')
            || $request->expectsJson();
    }

    /**
     * Configure JSON rendering for API requests.
     */
    private function registerJsonRendering(Exceptions $exceptions): void
    {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request, Throwable $e): bool => $this->isApiRequest($request)
        );
    }

    /**
     * Configure which custom exceptions should not be reported.
     */
    private function registerReporting(Exceptions $exceptions): void
    {
        $exceptions->dontReportWhen(
            fn (Throwable $e): bool => $e instanceof ApiException && $e->status() < 500
        );
    }

    /**
     * Handle validation exceptions.
     */
    private function registerValidationHandler(Exceptions $exceptions): void
    {
        $exceptions->render(function (
            ValidationException $e,
            Request $request
        ) {
            if (! $this->isApiRequest($request)) {
                return null;
            }

            return ApiErrorResponse::make(
                status: 422,
                detail: 'One or more fields contain invalid data',
                code: 'VALIDATION_FAILED',
                extensions: [
                    'errors' => $e->errors(),
                ],
            );
        });
    }

    /**
     * Handle custom application exceptions.
     */
    private function registerCustomExceptionHandler(
        Exceptions $exceptions
    ): void {
        $exceptions->render(function (
            ApiException $e,
            Request $request
        ) {
            if (! $this->isApiRequest($request)) {
                return null;
            }

            return ApiErrorResponse::make(
                status: $e->status(),
                detail: $e->getMessage(),
                code: $e->errorCode()
            );
        });
    }

    /**
     * Handle authentication exceptions.
     */
    private function registerAuthenticationHandler(Exceptions $exceptions): void
    {
        $exceptions->render(function (AuthenticationException $e, Request $request) {
            if (! $this->isApiRequest($request)) {
                return null;
            }

            $expired = $this->bearerTokenIsExpired($request);

            return ApiErrorResponse::make(
                status: 401,
                detail: $expired
                    ? 'Your session has expired. Please sign in again.'
                    : 'Authentication is required to access this resource.',
                code: $expired ? 'TOKEN_EXPIRED' : 'AUTHENTICATION_REQUIRED'
            );
        });
    }

    /**
     * Preserve responses explicitly provided by HttpResponseException.
     */
    private function registerHttpResponseHandler(
        Exceptions $exceptions
    ): void {
        $exceptions->render(function (
            HttpResponseException $e,
            Request $request
        ) {
            if (! $this->isApiRequest($request)) {
                return null;
            }

            return $e->getResponse();
        });
    }

    /**
     * Handle missing Eloquent models
     */
    private function registerModelNotFoundHandler(
        Exceptions $exceptions
    ): void {
        $exceptions->render(function (
            NotFoundHttpException $e,
            Request $request
        ) {
            if (! $this->isApiRequest($request)) {
                return null;
            }

            $previous = $e->getPrevious();

            // Not a missing model let the generic HTTP handler respond.
            if (! $previous instanceof ModelNotFoundException) {
                return null;
            }

            $resource = $this->resourceName($previous->getModel());

            return ApiErrorResponse::make(
                status: 404,
                detail: "This {$resource} resource was not found.",
                code: 'RESOURCE_NOT_FOUND'
            );
        });
    }

    /**
     * Handle standard HTTP exceptions.
     */
    private function registerHttpExceptionHandler(
        Exceptions $exceptions
    ): void {
        $exceptions->render(function (
            HttpExceptionInterface $e,
            Request $request
        ) {
            if (! $this->isApiRequest($request)) {
                return null;
            }

            $status = $e->getStatusCode();

            [$code, $detail] = $this->httpErrorDetails($status);

            // abort(4xx, '...') in the app explains what went wrong; keep that message. Framework exceptions (subclasses such
            // as throttling or a wrong HTTP method) and server errors keep the generic text, so nothing internal leaks.
            if ($e::class === HttpException::class && $status < 500 && $e->getMessage() !== '') {
                $detail = $e->getMessage();
            }

            $extensions = $status >= 500 && config('app.debug')
                ? ['debug' => ErrorDebug::describe($e)]
                : [];

            $response = ApiErrorResponse::make(
                status: $status,
                detail: $detail,
                code: $code,
                extensions: $extensions,
            );

            // Preserve headers such as Allow and Retry-After.
            foreach ($e->getHeaders() as $name => $value) {
                $response->headers->set($name, $value);
            }

            return $response;
        });
    }

    /**
     * Map HTTP status codes to consistent API error codes and messages.
     *
     * @return array{0: string, 1: string}
     */
    private function httpErrorDetails(int $status): array
    {
        return match ($status) {
            400 => [
                'BAD_REQUEST',
                'The request could not be understood.',
            ],

            401 => [
                'AUTHENTICATION_REQUIRED',
                'Valid authentication credentials are required.',
            ],

            403 => [
                'FORBIDDEN',
                'You are not allowed to perform this action.',
            ],

            404 => [
                'NOT_FOUND',
                'The requested resource could not be found.',
            ],

            405 => [
                'METHOD_NOT_ALLOWED',
                'This HTTP method is not supported for this endpoint.',
            ],

            406 => [
                'NOT_ACCEPTABLE',
                'The requested response format is not available.',
            ],

            408 => [
                'REQUEST_TIMEOUT',
                'The request could not be completed in time.',
            ],

            409 => [
                'CONFLICT',
                'The request conflicts with the current resource state.',
            ],

            410 => [
                'RESOURCE_GONE',
                'The requested resource is no longer available.',
            ],

            413 => [
                'PAYLOAD_TOO_LARGE',
                'The request payload exceeds the allowed size.',
            ],

            415 => [
                'UNSUPPORTED_MEDIA_TYPE',
                'The request content type is not supported.',
            ],

            416 => [
                'RANGE_NOT_SATISFIABLE',
                'The requested range cannot be satisfied.',
            ],

            419 => [
                'CSRF_TOKEN_MISMATCH',
                'The request could not be verified. Refresh your security token and try again.',
            ],

            422 => [
                'UNPROCESSABLE_CONTENT',
                'The request contains data that cannot be processed.',
            ],

            423 => [
                'RESOURCE_LOCKED',
                'The requested resource is currently locked.',
            ],

            425 => [
                'TOO_EARLY',
                'The request cannot be processed yet.',
            ],

            428 => [
                'PRECONDITION_REQUIRED',
                'The request is missing a required precondition.',
            ],

            429 => [
                'TOO_MANY_REQUESTS',
                'Too many requests. Please try again later.',
            ],

            431 => [
                'REQUEST_HEADERS_TOO_LARGE',
                'The request headers are too large.',
            ],

            500 => [
                'INTERNAL_SERVER_ERROR',
                'An unexpected error occurred. Please try again later.',
            ],

            501 => [
                'NOT_IMPLEMENTED',
                'This operation is not supported by the server.',
            ],

            502 => [
                'BAD_GATEWAY',
                'An upstream service returned an invalid response.',
            ],

            503 => [
                'SERVICE_UNAVAILABLE',
                'The service is temporarily unavailable. Please try again later.',
            ],

            504 => [
                'GATEWAY_TIMEOUT',
                'An upstream service did not respond in time.',
            ],

            default => [
                'HTTP_ERROR',
                'The request could not be completed.',
            ],
        };
    }

    /**
     * Handle any unexpected exceptions not handled above.
     */
    private function registerFallbackHandler(
        Exceptions $exceptions
    ): void {
        $exceptions->render(function (
            Throwable $e,
            Request $request
        ) {
            if (! $this->isApiRequest($request)) {
                return null;
            }

            return ApiErrorResponse::make(
                status: 500,
                detail: 'An unexpected error occurred. Please try again later.',
                code: 'INTERNAL_SERVER_ERROR',
                extensions: config('app.debug')
                    ? ['debug' => ErrorDebug::describe($e)]
                    : [],
            );
        });
    }

    /**
     * Helper functions
     */
    private function resourceName(string $modelClass): string
    {
        return Str::of(class_basename($modelClass))
            ->headline()
            ->lower()
            ->toString();
    }

    private function bearerTokenIsExpired(Request $request): bool
    {
        $plain = $request->bearerToken();

        if ($plain === null) {
            return false;
        }

        $token = PersonalAccessToken::findToken($plain);

        if ($token === null) {
            return false;
        }

        if ($token->expires_at !== null && $token->expires_at->isPast()) {
            return true;
        }

        $minutes = config('sanctum.expiration');

        return $minutes && $token->created_at->lte(now()->subMinutes($minutes));
    }
}
