<?php

use App\Http\Requests\Auth\ResetPasswordRequest;

beforeEach(function () {
    $this->rules = (new ResetPasswordRequest())->rules();
    $this->valid = ['email' => 'a@b.com', 'token' => 'abc123', 'password' => 'Str0ng!Pass'];
});

it('accepts valid data', function () {
    expect(failedFields($this->rules, $this->valid))->toBe([]);
});

it('requires email, token and password', function () {
    expect(failedFields($this->rules, []))->toEqualCanonicalizing(['email', 'token', 'password']);
});

it('requires the token to be a string', function () {
    expect(failedFields($this->rules, [...$this->valid, 'token' => 12345]))->toContain('token');
});

it('rejects weak passwords', function (string $password) {
    expect(failedFields($this->rules, [...$this->valid, 'password' => $password]))->toContain('password');
})->with('weak passwords');
