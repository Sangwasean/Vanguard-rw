<?php

use App\Models\User;

beforeEach(function () {
    $this->token = str_repeat('a', 64);
    $this->user = User::factory()->unverified()->withVerificationToken($this->token)->create();
});

it('verifies the email without issuing a session token', function () {
    $this->postJson('/api/v1/auth/verify-email', ['token' => $this->token])
        ->assertOk()
        ->assertJsonPath('message', 'Email verification was successful. You can now sign in.')
        ->assertJsonMissingPath('data.access_token');

    expect($this->user->fresh()->hasVerifiedEmail())->toBeTrue()
        ->and($this->user->fresh()->email_verification_token_hash)->toBeNull()
        ->and($this->user->tokens()->count())->toBe(0);
});

it('rejects an unknown token', function () {
    $this->postJson('/api/v1/auth/verify-email', ['token' => str_repeat('b', 64)])
        ->assertStatus(422)
        ->assertJsonPath('code', 'INVALID_VERIFICATION_TOKEN');

    expect($this->user->fresh()->hasVerifiedEmail())->toBeFalse()
        ->and($this->user->tokens()->count())->toBe(0);
});

it('rejects an expired token', function () {
    $this->travel(61)->minutes();

    $this->postJson('/api/v1/auth/verify-email', ['token' => $this->token])
        ->assertStatus(422)
        ->assertJsonPath('code', 'INVALID_VERIFICATION_TOKEN');
});

it('does not let a token be used twice', function () {
    $payload = ['token' => $this->token];

    $this->postJson('/api/v1/auth/verify-email', $payload)->assertOk();
    $this->postJson('/api/v1/auth/verify-email', $payload)
        ->assertStatus(422)
        ->assertJsonPath('code', 'INVALID_VERIFICATION_TOKEN');
});

it('rejects a token once the account is verified and has no pending token', function () {
    $this->user->forceFill([
        'email_verified_at' => now(),
        'email_verification_token_hash' => null,
        'email_verification_token_expires_at' => null,
    ])->save();

    $this->postJson('/api/v1/auth/verify-email', ['token' => $this->token])
        ->assertStatus(422)
        ->assertJsonPath('code', 'INVALID_VERIFICATION_TOKEN');
});

it('rejects a missing token', function () {
    $this->postJson('/api/v1/auth/verify-email', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['token']);
});
