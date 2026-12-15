<?php

use App\Models\User;

dataset('limited endpoints', [
    'register (5 per minute)' => ['/api/v1/auth/register', [], 5],
    'verify-email (5 per 10 min per token)' => ['/api/v1/auth/verify-email', ['token' => str_repeat('a', 64)], 5],
    'resend verification link (1 per minute per email)' => ['/api/v1/auth/resend-verification-link', ['email' => 'a@example.com'], 1],
    'login (5 per minute per email)' => ['/api/v1/auth/login', ['email' => 'a@example.com', 'password' => 'wrong'], 5],
    'forgot-password (1 per minute per email)' => ['/api/v1/auth/forgot-password', ['email' => 'a@example.com'], 1],
    'reset-password (10 per minute per IP)' => ['/api/v1/auth/reset-password', ['email' => 'a@example.com', 'token' => 'x', 'password' => 'N3w!Password'], 10],
]);

it('blocks requests over the limit with a 429', function (string $uri, array $payload, int $allowed) {
    foreach (range(1, $allowed) as $_) {
        expect($this->postJson($uri, $payload)->status())->not->toBe(429);
    }

    $this->postJson($uri, $payload)
        ->assertStatus(429)
        ->assertJsonPath('code', 'TOO_MANY_REQUESTS')
        ->assertHeader('Retry-After');
})->with('limited endpoints');

it('tracks login limits per email, so other emails are unaffected', function () {
    foreach (range(1, 5) as $_) {
        $this->postJson('/api/v1/auth/login', ['email' => 'a@example.com', 'password' => 'x']);
    }

    $this->postJson('/api/v1/auth/login', ['email' => 'a@example.com', 'password' => 'x'])->assertStatus(429);
    $this->postJson('/api/v1/auth/login', ['email' => 'b@example.com', 'password' => 'x'])->assertUnauthorized();
});

it('cannot dodge the login limit by changing letter case', function () {
    $variants = ['a@example.com', 'A@example.com', 'a@EXAMPLE.com', 'A@Example.com', 'a@Example.com'];

    foreach ($variants as $email) {
        $this->postJson('/api/v1/auth/login', ['email' => $email, 'password' => 'x'])->assertUnauthorized();
    }

    $this->postJson('/api/v1/auth/login', ['email' => 'A@EXAMPLE.COM', 'password' => 'x'])->assertStatus(429);
});

it('limits password changes per user', function () {
    $token = bearerFor(User::factory()->create());
    $payload = ['current_password' => 'wrong', 'new_password' => 'N3w!Password'];

    foreach (range(1, 5) as $_) {
        $this->withToken($token)->putJson('/api/v1/auth/change-password', $payload)->assertStatus(422);
    }

    $this->withToken($token)->putJson('/api/v1/auth/change-password', $payload)->assertStatus(429);
});

it('gives signed-in accounts room for background polling, counted per account', function () {
    $token = bearerFor(User::factory()->create());

    foreach (range(1, 80) as $attempt) {
        $this->withToken($token)->getJson('/api/v1/me')->assertOk();
    }
});
