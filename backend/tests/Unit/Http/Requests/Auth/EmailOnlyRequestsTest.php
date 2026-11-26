<?php

use App\Http\Requests\Auth\ForgotPasswordRequest;
use App\Http\Requests\Auth\ResendEmailVerificationRequest;

dataset('email only requests', [
    'resend verification link' => [ResendEmailVerificationRequest::class],
    'forgot password' => [ForgotPasswordRequest::class],
]);

it('requires an email', function (string $class) {
    expect(failedFields((new $class())->rules(), []))->toBe(['email']);
})->with('email only requests');

it('rejects malformed emails', function (string $class, string $email) {
    expect(failedFields((new $class())->rules(), ['email' => $email]))->toContain('email');
})->with('email only requests')->with('invalid emails');

it('does not reveal whether the email is registered', function (string $class) {
    expect(failedFields((new $class())->rules(), ['email' => 'unknown@example.com']))->toBe([]);
})->with('email only requests');
