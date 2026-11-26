<?php

use App\Models\User;
use App\Notifications\Auth\VerifyEmailNotification;
use Illuminate\Support\Facades\Notification;

const NEUTRAL_RESEND_MESSAGE = 'If an unverified account exists for this email address, a new verification link will arrive shortly.';

it('sends a new link to an unverified user', function () {
    $user = User::factory()->unverified()->withVerificationToken(str_repeat('a', 64))->create();
    $oldHash = $user->email_verification_token_hash;
    Notification::fake();

    $this->postJson('/api/v1/auth/resend-verification-link', ['email' => $user->email])
        ->assertStatus(202)
        ->assertExactJson(['message' => NEUTRAL_RESEND_MESSAGE]);

    Notification::assertSentTo($user, VerifyEmailNotification::class);
    expect($user->fresh()->email_verification_token_hash)->not->toBe($oldHash)
        ->and($user->fresh()->email_verification_token_expires_at->isFuture())->toBeTrue();
});

it('gives the same answer for an unknown email and sends nothing', function () {
    Notification::fake();

    $this->postJson('/api/v1/auth/resend-verification-link', ['email' => 'nobody@example.com'])
        ->assertStatus(202)
        ->assertExactJson(['message' => NEUTRAL_RESEND_MESSAGE]);

    Notification::assertNothingSent();
});

it('sends nothing to an already-verified user', function () {
    $user = User::factory()->create();
    Notification::fake();

    $this->postJson('/api/v1/auth/resend-verification-link', ['email' => $user->email])
        ->assertStatus(202)
        ->assertExactJson(['message' => NEUTRAL_RESEND_MESSAGE]);

    Notification::assertNothingSent();
    expect($user->fresh()->email_verification_token_hash)->toBeNull();
});

it('rejects a malformed email', function () {
    $this->postJson('/api/v1/auth/resend-verification-link', ['email' => 'not-an-email'])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['email']);
});
