<?php

namespace App\Exceptions\utils;

use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;

final class ApiErrorResponse
{
    private const RESERVED_PROPERTIES = [
        'timestamp' => true,
        'status' => true,
        'title' => true,
        'detail' => true,
        'code' => true,
    ];

    public static function make(
        int $status,
        string $detail,
        string $code,
        array $extensions = [],
    ): JsonResponse {

        $body = [
            'timestamp' => now()->utc()->toIso8601String(),

            'status' => $status,

            'title' => SymfonyResponse::$statusTexts[$status]
                ?? 'HTTP Error',

            'detail' => $detail,

            'code' => $code,
        ];

        // Prevent extension properties from overwriting standard properties.
        $extensions = array_diff_key(
            $extensions,
            self::RESERVED_PROPERTIES
        );

        return response()->json(
            array_merge($body, $extensions),
            $status,
            [
                'Content-Type' => 'application/problem+json',
            ]
        );
    }
}
