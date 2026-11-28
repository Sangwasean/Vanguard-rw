<?php

use App\Models\User;

it('accepts a token inside its lifetime', function () {
    config(['sanctum.expiration' => 60]);
    $token = bearerFor(User::factory()->create());

    $this->travel(59)->minutes();

    $this->withToken($token)->getJson('/api/v1/me')->assertOk();
});

it('reports TOKEN_EXPIRED once the configured lifetime has passed', function () {
    config(['sanctum.expiration' => 60]);
    $token = bearerFor(User::factory()->create());

    $this->travel(61)->minutes();

    $this->withToken($token)->getJson('/api/v1/me')
        ->assertUnauthorized()
        ->assertJsonPath('code', 'TOKEN_EXPIRED');
});

it('reports TOKEN_EXPIRED for a token past its own expires_at', function () {
    $token = User::factory()->create()->createToken('short', ['*'], now()->addMinutes(10))->plainTextToken;

    $this->travel(11)->minutes();

    $this->withToken($token)->getJson('/api/v1/me')
        ->assertUnauthorized()
        ->assertJsonPath('code', 'TOKEN_EXPIRED');
});

it('reports AUTHENTICATION_REQUIRED for a token that never existed', function () {
    $this->withToken('1|never-issued')->getJson('/api/v1/me')
        ->assertUnauthorized()
        ->assertJsonPath('code', 'AUTHENTICATION_REQUIRED');
});
