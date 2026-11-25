<?php

use App\Http\Requests\Auth\RegisterNewUserRequest;
use App\Models\User;

beforeEach(function () {
    $this->rules = (new RegisterNewUserRequest())->rules();
});

it('accepts a valid email and a strong password', function (string $password) {
    expect(failedFields($this->rules, ['email' => 'new@example.com', 'password' => $password]))->toBe([]);
})->with('strong passwords');

it('requires email and password', function () {
    expect(failedFields($this->rules, []))->toEqualCanonicalizing(['email', 'password']);
});

it('rejects malformed emails', function (string $email) {
    expect(failedFields($this->rules, ['email' => $email, 'password' => 'Str0ng!Pass']))->toContain('email');
})->with('invalid emails');

it('rejects weak passwords', function (string $password) {
    expect(failedFields($this->rules, ['email' => 'new@example.com', 'password' => $password]))->toContain('password');
})->with('weak passwords');

it('rejects an email that is already registered', function () {
    User::factory()->create(['email' => 'taken@example.com']);

    expect(failedFields($this->rules, ['email' => 'taken@example.com', 'password' => 'Str0ng!Pass']))->toContain('email');
});
