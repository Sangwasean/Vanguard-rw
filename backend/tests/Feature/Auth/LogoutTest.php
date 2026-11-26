<?php

use App\Models\User;
use Laravel\Sanctum\Sanctum;

it('revokes only the current token', function () {
    $user = User::factory()->create();
    $current = bearerFor($user);
    $user->createToken('other-device');

    $this->withToken($current)->postJson('/api/v1/auth/logout')
        ->assertOk()
        ->assertExactJson(['message' => 'Logged out']);

    expect($user->tokens()->count())->toBe(1);
});

it('makes the revoked token unusable', function () {
    $token = bearerFor(User::factory()->create());

    $this->withToken($token)->postJson('/api/v1/auth/logout')->assertOk();

    $this->app['auth']->forgetGuards();
    $this->withToken($token)->getJson('/api/user')
        ->assertUnauthorized()
        ->assertJsonPath('code', 'AUTHENTICATION_REQUIRED');
});

it('requires authentication', function () {
    $this->postJson('/api/v1/auth/logout')
        ->assertUnauthorized()
        ->assertJsonPath('code', 'AUTHENTICATION_REQUIRED');
});

it('rejects a garbage token', function () {
    $this->withToken('1|not-a-real-token')->postJson('/api/v1/auth/logout')
        ->assertUnauthorized();
});

it('returns 400 when the authenticated user has no personal access token', function () {
    $this->actingAs(User::factory()->create(), 'sanctum');

    $this->postJson('/api/v1/auth/logout')
        ->assertStatus(400)
        ->assertJsonPath('message', 'No bearer token to revoke');
});

it('logs out of all devices without touching other users', function () {
    $user = User::factory()->create();
    $other = User::factory()->create();
    $token = bearerFor($user);
    $user->createToken('second-device');
    $other->createToken('their-device');

    $this->withToken($token)->postJson('/api/v1/auth/logout-all')
        ->assertOk()
        ->assertJsonPath('message', 'You have been logged out across all devices');

    expect($user->tokens()->count())->toBe(0)
        ->and($other->tokens()->count())->toBe(1);
});

it('requires authentication to log out of all devices', function () {
    $this->postJson('/api/v1/auth/logout-all')->assertUnauthorized();
});
