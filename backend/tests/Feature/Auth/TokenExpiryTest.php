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

it('signs in with a token that lapses after the idle period', function () {
    config(['sanctum.idle_expiration' => 60]);
    $user = User::factory()->create(['password' => 'Secret#123']);

    $token = $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Secret#123'])->assertOk()->json('data.access_token');
    $this->travel(61)->minutes();

    $this->withToken($token)->getJson('/api/v1/me')
        ->assertUnauthorized()
        ->assertJsonPath('code', 'TOKEN_EXPIRED')
        ->assertJsonPath('detail', 'Your session has expired. Please sign in again.');
});

it('keeps a token alive while it is being used', function () {
    config(['sanctum.idle_expiration' => 60 * 24, 'sanctum.expiration' => 60 * 24 * 90]);
    $token = User::factory()->create()->createToken('access_token', ['*'], now()->addDay())->plainTextToken;

    foreach (range(1, 5) as $day) {
        $this->travel(20)->hours();
        $this->withToken($token)->getJson('/api/v1/me')->assertOk();
        $this->app['auth']->forgetGuards();
    }

    $this->travel(25)->hours();
    $this->withToken($token)->getJson('/api/v1/me')->assertUnauthorized()->assertJsonPath('code', 'TOKEN_EXPIRED');
});

it('stops renewing a token at its absolute lifetime', function () {
    config(['sanctum.idle_expiration' => 60 * 24, 'sanctum.expiration' => 60 * 24 * 3]);
    $token = bearerFor(User::factory()->create());

    foreach (range(1, 3) as $day) {
        $this->travel(20)->hours();
        $this->withToken($token)->getJson('/api/v1/me')->assertOk();
        $this->app['auth']->forgetGuards();
    }

    $this->travel(20)->hours();
    $this->withToken($token)->getJson('/api/v1/me')->assertUnauthorized()->assertJsonPath('code', 'TOKEN_EXPIRED');
});
