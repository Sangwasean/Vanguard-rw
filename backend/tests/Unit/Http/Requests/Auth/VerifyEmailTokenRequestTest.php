<?php

use App\Http\Requests\Auth\VerifyEmailTokenRequest;

beforeEach(function () {
    $this->rules = (new VerifyEmailTokenRequest())->rules();
});

it('requires a token', function () {
    expect(failedFields($this->rules, []))->toBe(['token']);
});

it('accepts a 256-bit hex token', function () {
    expect(failedFields($this->rules, ['token' => str_repeat('a', 64)]))->toBe([]);
});

it('rejects malformed or truncated tokens', function (string $token) {
    expect(failedFields($this->rules, ['token' => $token]))->toContain('token');
})->with([
    'short token' => '0123456789abcdef',
    'non-hex token' => str_repeat('z', 64),
    'too long' => str_repeat('a', 65),
]);
