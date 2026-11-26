<?php

use App\Exceptions\EmailVerificationException;
use App\Models\User;
use App\Services\Auth\AuthService;

beforeEach(function () {
    $this->service = new AuthService();
    $this->user = User::factory()->unverified()->create();
});

it('generates a cryptographically random URL-safe token', function () {
    $token = $this->service->generateEmailVerificationToken($this->user);

    expect($token)->toMatch('/\A[a-f0-9]{64}\z/');
});

it('stores only a SHA-256 hash of the token', function () {
    $token = $this->service->generateEmailVerificationToken($this->user);
    $stored = $this->user->fresh()->email_verification_token_hash;

    expect($stored)->toBe(hash('sha256', $token))
        ->and($stored)->not->toBe($token);
});

it('sets the token expiry from config', function () {
    $this->freezeTime();
    config(['auth.email_verification_token_expires' => 15]);

    $this->service->generateEmailVerificationToken($this->user);

    expect($this->user->fresh()->email_verification_token_expires_at->timestamp)
        ->toBe(now()->addMinutes(15)->timestamp);
});

it('replaces an existing token when a new link is requested', function () {
    $firstToken = $this->service->generateEmailVerificationToken($this->user);
    $firstHash = $this->user->fresh()->email_verification_token_hash;

    $secondToken = $this->service->generateEmailVerificationToken($this->user);

    expect($secondToken)->not->toBe($firstToken)
        ->and($this->user->fresh()->email_verification_token_hash)->not->toBe($firstHash);
});

it('verifies the account and consumes the token', function () {
    $token = $this->service->generateEmailVerificationToken($this->user);

    expect($this->service->verifyEmailToken($token))->toBeNull();

    $user = $this->user->fresh();
    expect($user->email_verified_at)->not->toBeNull()
        ->and($user->email_verification_token_hash)->toBeNull()
        ->and($user->email_verification_token_expires_at)->toBeNull()
        ->and($user->tokens()->count())->toBe(0);
});

it('rejects an invalid token without verifying the account', function () {
    $this->service->generateEmailVerificationToken($this->user);

    expect(fn () => $this->service->verifyEmailToken(str_repeat('a', 64)))
        ->toThrow(EmailVerificationException::class)
        ->and($this->user->fresh()->email_verified_at)->toBeNull();
});

it('rejects an expired token', function () {
    $token = $this->service->generateEmailVerificationToken($this->user);

    $this->travel(61)->minutes();

    expect(fn () => $this->service->verifyEmailToken($token))
        ->toThrow(EmailVerificationException::class);
});

it('accepts a token just before it expires', function () {
    config(['auth.email_verification_token_expires' => 30]);
    $token = $this->service->generateEmailVerificationToken($this->user);

    $this->travel(29)->minutes();

    expect($this->service->verifyEmailToken($token))->toBeNull();
});

it('does not allow a verification token to be used twice', function () {
    $token = $this->service->generateEmailVerificationToken($this->user);
    $this->service->verifyEmailToken($token);

    expect(fn () => $this->service->verifyEmailToken($token))
        ->toThrow(EmailVerificationException::class);
});
