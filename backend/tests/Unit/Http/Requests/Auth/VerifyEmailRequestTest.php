<?php

use App\Http\Requests\Auth\VerifyEmailRequest;

beforeEach(function () {
    $this->rules = (new VerifyEmailRequest())->rules();
});

it('requires email and otp', function () {
    expect(failedFields($this->rules, []))->toEqualCanonicalizing(['email', 'otp']);
});

it('rejects malformed emails', function (string $email) {
    expect(failedFields($this->rules, ['email' => $email, 'otp' => '123456']))->toContain('email');
})->with('invalid emails');

it('requires the otp to be a string', function () {
    expect(failedFields($this->rules, ['email' => 'a@b.com', 'otp' => 123456]))->toContain('otp');
});

it('does not reveal whether the email is registered', function () {
    expect(failedFields($this->rules, ['email' => 'unknown@example.com', 'otp' => '123456']))->toBe([]);
});
