<?php

use App\Models\User;
use App\Notifications\Auth\VerifyEmailNotification;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;

beforeEach(function () {
    $this->payload = ['email' => 'jane@example.com', 'password' => 'Str0ng!Pass'];
});

it('creates an unverified user with a hashed password', function () {
    Notification::fake();

    $this->postJson('/api/v1/auth/register', $this->payload)
        ->assertCreated()
        ->assertExactJson(['message' => 'Verify your email address']);

    $user = User::firstWhere('email', 'jane@example.com');

    expect($user)->not->toBeNull()
        ->and($user->hasVerifiedEmail())->toBeFalse()
        ->and(Hash::check('Str0ng!Pass', $user->password))->toBeTrue();
});

it('emails a secure link token whose hash alone is stored', function () {
    Notification::fake();

    $this->postJson('/api/v1/auth/register', $this->payload)->assertCreated();

    $user = User::firstWhere('email', 'jane@example.com');
    Notification::assertSentTo($user, VerifyEmailNotification::class);

    $url = Notification::sent($user, VerifyEmailNotification::class)
        ->first()->toMail($user)->viewData['verificationUrl'];
    parse_str((string) parse_url($url, PHP_URL_FRAGMENT), $fragment);
    $token = $fragment['token'] ?? '';

    expect($token)->toMatch('/\A[a-f0-9]{64}\z/')
        ->and($user->email_verification_token_hash)->toBe(hash('sha256', $token))
        ->and($user->email_verification_token_expires_at->isFuture())->toBeTrue();
});

it('does not issue a token before the email is verified', function () {
    Notification::fake();

    $this->postJson('/api/v1/auth/register', $this->payload)
        ->assertJsonMissingPath('data.access_token');

    expect(User::firstWhere('email', 'jane@example.com')->tokens()->count())->toBe(0);
});

it('rejects an email that is already registered', function () {
    User::factory()->create(['email' => 'jane@example.com']);
    Notification::fake();

    $this->postJson('/api/v1/auth/register', $this->payload)
        ->assertStatus(422)
        ->assertJsonPath('code', 'VALIDATION_FAILED')
        ->assertJsonValidationErrors(['email']);

    Notification::assertNothingSent();
});

it('rejects an empty payload', function () {
    $this->postJson('/api/v1/auth/register', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['email', 'password']);

    expect(User::count())->toBe(0);
});

it('ignores fields the client must not control', function () {
    Notification::fake();

    $this->postJson('/api/v1/auth/register', $this->payload + [
            'email_verified_at' => now()->toDateTimeString(),
            'is_onboarded' => true,
            'account_type' => 'admin',
        ])->assertCreated();

    $user = User::firstWhere('email', 'jane@example.com')->fresh();

    expect($user->hasVerifiedEmail())->toBeFalse()
        ->and($user->is_onboarded)->toBeFalse()
        ->and($user->account_type)->toBeNull();
});
