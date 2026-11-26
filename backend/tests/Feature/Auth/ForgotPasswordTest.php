<?php

use App\Models\User;
use App\Notifications\Auth\ResetPasswordNotification;
use Illuminate\Support\Facades\Notification;

const NEUTRAL_FORGOT_MESSAGE = 'If an account exists for this email address, a password reset link will arrive shortly.';

it('sends a reset notification to a registered email', function () {
    $user = User::factory()->create();
    Notification::fake();

    $this->postJson('/api/v1/auth/forgot-password', ['email' => $user->email])
        ->assertStatus(202)
        ->assertExactJson(['message' => NEUTRAL_FORGOT_MESSAGE]);

    Notification::assertSentTo($user, ResetPasswordNotification::class);
    $this->assertDatabaseHas('password_reset_tokens', ['email' => $user->email]);
});

it('gives the same answer for an unknown email and sends nothing', function () {
    Notification::fake();

    $this->postJson('/api/v1/auth/forgot-password', ['email' => 'nobody@example.com'])
        ->assertStatus(202)
        ->assertExactJson(['message' => NEUTRAL_FORGOT_MESSAGE]);

    Notification::assertNothingSent();
    $this->assertDatabaseCount('password_reset_tokens', 0);
});

it('rejects a malformed email', function () {
    $this->postJson('/api/v1/auth/forgot-password', ['email' => 'not-an-email'])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['email']);
});
