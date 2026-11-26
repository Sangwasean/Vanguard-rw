<?php

use App\Models\User;
use App\Notifications\Auth\VerifyEmailNotification;
use Illuminate\Support\Facades\Notification;

const NEUTRAL_RESEND_MESSAGE = 'If the email address is registered, a new OTP will arrive shortly';

it('sends a new OTP to an unverified user', function () {
    $user = User::factory()->unverified()->withOtp('123456')->create();
    $oldHash = $user->email_verification_code_hash;
    Notification::fake();

    $this->postJson('/api/v1/auth/resend-otp', ['email' => $user->email])
        ->assertStatus(202)
        ->assertExactJson(['message' => NEUTRAL_RESEND_MESSAGE]);

    Notification::assertSentTo($user, VerifyEmailNotification::class);
    expect($user->fresh()->email_verification_code_hash)->not->toBe($oldHash);
});

it('gives the same answer for an unknown email and sends nothing', function () {
    Notification::fake();

    $this->postJson('/api/v1/auth/resend-otp', ['email' => 'nobody@example.com'])
        ->assertStatus(202)
        ->assertExactJson(['message' => NEUTRAL_RESEND_MESSAGE]);

    Notification::assertNothingSent();
});

it('sends nothing to an already-verified user', function () {
    $user = User::factory()->create();
    Notification::fake();

    $this->postJson('/api/v1/auth/resend-otp', ['email' => $user->email])
        ->assertStatus(202)
        ->assertExactJson(['message' => NEUTRAL_RESEND_MESSAGE]);

    Notification::assertNothingSent();
    expect($user->fresh()->email_verification_code_hash)->toBeNull();
});

it('rejects a malformed email', function () {
    $this->postJson('/api/v1/auth/resend-otp', ['email' => 'not-an-email'])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['email']);
});
