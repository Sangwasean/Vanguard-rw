<?php

use App\Models\User;

beforeEach(function () {
    $this->user = User::factory()->unverified()->withOtp('123456')->create();
});

it('verifies the email and returns a token that works', function () {
    $response = $this->postJson('/api/v1/auth/verify-email', [
        'email' => $this->user->email,
        'otp' => '123456',
    ])
        ->assertOk()
        ->assertJsonPath('message', 'Email verification was successful')
        ->assertJsonStructure(['data' => ['access_token']]);

    expect($this->user->fresh()->hasVerifiedEmail())->toBeTrue();

    $this->app['auth']->forgetGuards();
    $this->withToken($response->json('data.access_token'))
        ->getJson('/api/user')
        ->assertOk()
        ->assertJsonPath('email', $this->user->email);
});

it('rejects a wrong OTP', function () {
    $this->postJson('/api/v1/auth/verify-email', [
        'email' => $this->user->email,
        'otp' => '000000',
    ])
        ->assertStatus(422)
        ->assertJsonPath('code', 'INVALID_VERIFICATION_CODE');

    expect($this->user->fresh()->hasVerifiedEmail())->toBeFalse()
        ->and($this->user->tokens()->count())->toBe(0);
});

it('rejects an expired OTP', function () {
    $this->travel(31)->minutes();

    $this->postJson('/api/v1/auth/verify-email', [
        'email' => $this->user->email,
        'otp' => '123456',
    ])
        ->assertStatus(422)
        ->assertJsonPath('detail', 'OTP has expired, request for a new one');
});

it('answers an unknown email exactly like a wrong OTP', function () {
    $unknown = $this->postJson('/api/v1/auth/verify-email', [
        'email' => 'nobody@example.com',
        'otp' => '123456',
    ]);
    $wrong = $this->postJson('/api/v1/auth/verify-email', [
        'email' => $this->user->email,
        'otp' => '000000',
    ]);

    expect($unknown->status())->toBe($wrong->status())
        ->and($unknown->json('code'))->toBe($wrong->json('code'))
        ->and($unknown->json('detail'))->toBe($wrong->json('detail'));
});

it('does not accept another user\'s OTP', function () {
    User::factory()->unverified()->withOtp('654321')->create();

    $this->postJson('/api/v1/auth/verify-email', [
        'email' => $this->user->email,
        'otp' => '654321',
    ])->assertStatus(422);
});

it('does not let an OTP be used twice', function () {
    $payload = ['email' => $this->user->email, 'otp' => '123456'];

    $this->postJson('/api/v1/auth/verify-email', $payload)->assertOk();
    $this->postJson('/api/v1/auth/verify-email', $payload)
        ->assertStatus(422)
        ->assertJsonPath('code', 'INVALID_VERIFICATION_CODE');
});

it('rejects an already-verified user who has no OTP', function () {
    $verified = User::factory()->create();

    $this->postJson('/api/v1/auth/verify-email', [
        'email' => $verified->email,
        'otp' => '123456',
    ])->assertStatus(422);
});

it('rejects an empty payload', function () {
    $this->postJson('/api/v1/auth/verify-email', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['email', 'otp']);
});
