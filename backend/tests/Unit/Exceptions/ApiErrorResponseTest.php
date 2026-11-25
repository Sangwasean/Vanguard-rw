<?php

use App\Exceptions\utils\ApiErrorResponse;
use Illuminate\Support\Carbon;

it('builds a problem+json response with the standard fields', function () {
    $this->travelTo(Carbon::parse('2026-11-24 10:00:00', 'UTC'));

    $response = ApiErrorResponse::make(404, 'Nothing here', 'NOT_FOUND');

    expect($response->getStatusCode())->toBe(404)
        ->and($response->headers->get('Content-Type'))->toBe('application/problem+json')
        ->and($response->getData(true))->toBe([
            'timestamp' => '2026-11-24T10:00:00+00:00',
            'status' => 404,
            'title' => 'Not Found',
            'detail' => 'Nothing here',
            'code' => 'NOT_FOUND',
        ]);
});

it('falls back to a generic title for unknown statuses', function () {
    $body = ApiErrorResponse::make(599, 'x', 'X')->getData(true);

    expect($body['title'])->toBe('HTTP Error');
});

it('adds extension properties to the body', function () {
    $body = ApiErrorResponse::make(422, 'Invalid', 'VALIDATION_FAILED', [
        'errors' => ['email' => ['Required']],
    ])->getData(true);

    expect($body['errors'])->toBe(['email' => ['Required']]);
});

it('never lets extensions overwrite the standard fields', function () {
    $body = ApiErrorResponse::make(400, 'Real detail', 'REAL_CODE', [
        'status' => 999,
        'title' => 'Hacked',
        'detail' => 'Hacked',
        'code' => 'HACKED',
        'timestamp' => 'Hacked',
    ])->getData(true);

    expect($body['status'])->toBe(400)
        ->and($body['title'])->toBe('Bad Request')
        ->and($body['detail'])->toBe('Real detail')
        ->and($body['code'])->toBe('REAL_CODE')
        ->and($body['timestamp'])->not->toBe('Hacked');
});
