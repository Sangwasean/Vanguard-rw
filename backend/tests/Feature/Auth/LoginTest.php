<?php

use App\Models\User;

it('logs in a verified user and returns a working token', function () {
    $user = User::factory()->create();

    $response = $this->postJson('/api/v1/auth/login', [
        'email' => $user->email,
        'password' => 'password',
    ])
        ->assertOk()
        ->assertJsonPath('message', 'Login was successful')
        ->assertJsonStructure(['data' => ['access_token']]);

    expect($user->tokens()->count())->toBe(1)
        ->and($user->tokens()->first()->name)->toBe('access_token');

    $this->withToken($response->json('data.access_token'))
        ->getJson('/api/v1/me')
        ->assertOk()
        ->assertJsonPath('data.email', $user->email);
});

it('issues a separate token for each login', function () {
    $user = User::factory()->create();
    $credentials = ['email' => $user->email, 'password' => 'password'];

    $this->postJson('/api/v1/auth/login', $credentials)->assertOk();
    $this->postJson('/api/v1/auth/login', $credentials)->assertOk();

    expect($user->tokens()->count())->toBe(2);
});

it('rejects a wrong password', function () {
    $user = User::factory()->create();

    $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'wrong'])
        ->assertUnauthorized()
        ->assertJsonPath('code', 'INVALID_CREDENTIALS');

    expect($user->tokens()->count())->toBe(0);
});

it('answers an unknown email exactly like a wrong password', function () {
    $user = User::factory()->create();

    $unknown = $this->postJson('/api/v1/auth/login', ['email' => 'nobody@example.com', 'password' => 'wrong']);
    $wrong = $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'wrong']);

    expect($unknown->status())->toBe($wrong->status())
        ->and($unknown->json('code'))->toBe($wrong->json('code'))
        ->and($unknown->json('detail'))->toBe($wrong->json('detail'));
});

it('refuses an unverified user who has the right password', function () {
    $user = User::factory()->unverified()->create();

    $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'password'])
        ->assertForbidden()
        ->assertJsonPath('code', 'EMAIL_NOT_VERIFIED');

    expect($user->tokens()->count())->toBe(0);
});

it('does not reveal verification status when the password is wrong', function () {
    $user = User::factory()->unverified()->create();

    $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'wrong'])
        ->assertUnauthorized()
        ->assertJsonPath('code', 'INVALID_CREDENTIALS');
});

it('rejects an empty payload', function () {
    $this->postJson('/api/v1/auth/login', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['email', 'password']);
});
