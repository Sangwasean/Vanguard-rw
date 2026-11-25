<?php

use App\Http\Requests\Auth\LoginRequest;

beforeEach(function () {
    $this->rules = (new LoginRequest())->rules();
});

it('requires email and password', function () {
    expect(failedFields($this->rules, []))->toEqualCanonicalizing(['email', 'password']);
});

it('rejects malformed emails', function (string $email) {
    expect(failedFields($this->rules, ['email' => $email, 'password' => 'x']))->toContain('email');
})->with('invalid emails');

it('does not enforce the password policy on login', function () {
    expect(failedFields($this->rules, ['email' => 'a@b.com', 'password' => 'x']))->toBe([]);
});
