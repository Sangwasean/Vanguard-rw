<?php

use App\Exceptions\EmailNotVerifiedException;
use App\Exceptions\InvalidCredentialsException;
use App\Exceptions\OtpException;
use App\Exceptions\PasswordResetException;
use App\Exceptions\ResourceNotFoundException;
use App\Exceptions\utils\ApiException;

dataset('api exceptions', [
    'email not verified' => [EmailNotVerifiedException::class, 403, 'EMAIL_NOT_VERIFIED', 'Your email address is not verified.'],
    'invalid credentials' => [InvalidCredentialsException::class, 401, 'INVALID_CREDENTIALS', 'Invalid email or password.'],
    'otp' => [OtpException::class, 422, 'INVALID_VERIFICATION_CODE', 'Invalid OTP'],
    'password reset' => [PasswordResetException::class, 422, 'INVALID_RESET_TOKEN', 'The password reset link is invalid or has expired.'],
    'not found' => [ResourceNotFoundException::class, 404, 'RESOURCE_NOT_FOUND', 'This resource was not found.'],
]);

it('exposes the right status, code and default message', function (string $class, int $status, string $code, string $message) {
    $exception = new $class();

    expect($exception)->toBeInstanceOf(ApiException::class)
        ->and($exception->status())->toBe($status)
        ->and($exception->errorCode())->toBe($code)
        ->and($exception->getMessage())->toBe($message)
        ->and($exception->extensions())->toBe([]);
})->with('api exceptions');

it('accepts a custom message', function (string $class) {
    expect((new $class('Custom message'))->getMessage())->toBe('Custom message');
})->with([
    'otp' => [OtpException::class],
    'not found' => [ResourceNotFoundException::class],
]);
