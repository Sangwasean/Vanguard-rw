<?php

use App\Models\User;
use App\Notifications\Auth\ResetPasswordNotification;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;

it('hashes the password when it is set', function () {
    $user = User::factory()->create(['password' => 'Str0ng!Pass']);

    expect($user->password)->not->toBe('Str0ng!Pass')
        ->and(Hash::check('Str0ng!Pass', $user->password))->toBeTrue();
});

it('hides the password and verification token hash when serialised', function () {
    $user = User::factory()->unverified()->withVerificationToken('secret-link-token')->create();

    expect($user->toArray())
        ->not->toHaveKey('password')
        ->not->toHaveKey('email_verification_token_hash');
});

it('casts the verification fields', function () {
    $user = User::factory()->withVerificationToken('secret-link-token')->create()->fresh();

    expect($user->email_verified_at)->toBeInstanceOf(CarbonInterface::class)
        ->and($user->email_verification_token_expires_at)->toBeInstanceOf(CarbonInterface::class)
        ->and($user->is_onboarded)->toBeFalse();
});

it('knows whether the email is verified', function () {
    expect(User::factory()->create()->hasVerifiedEmail())->toBeTrue()
        ->and(User::factory()->unverified()->create()->hasVerifiedEmail())->toBeFalse();
});

it('sends the custom reset notification', function () {
    Notification::fake();
    $user = User::factory()->create();

    $user->sendPasswordResetNotification('token-123');

    Notification::assertSentTo($user, ResetPasswordNotification::class);
});
