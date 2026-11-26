<?php

use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->valid = [
        'email' => $this->user->email,
        'token' => Password::createToken($this->user),
        'password' => 'N3w!Password',
    ];
});

it('resets the password and revokes every token', function () {
    $this->user->createToken('phone');
    $this->user->createToken('laptop');

    $this->postJson('/api/v1/auth/reset-password', $this->valid)
        ->assertOk()
        ->assertJsonPath('message', 'Password reset was successful, proceed to login.');

    expect(Hash::check('N3w!Password', $this->user->fresh()->password))->toBeTrue()
        ->and($this->user->tokens()->count())->toBe(0);
    $this->assertDatabaseMissing('password_reset_tokens', ['email' => $this->user->email]);
});

it('lets the user log in with the new password', function () {
    $this->postJson('/api/v1/auth/reset-password', $this->valid)->assertOk();

    $this->postJson('/api/v1/auth/login', [
        'email' => $this->user->email,
        'password' => 'N3w!Password',
    ])->assertOk();
});

it('lets a reset token be used only once', function () {
    $this->postJson('/api/v1/auth/reset-password', $this->valid)->assertOk();

    $this->postJson('/api/v1/auth/reset-password', $this->valid)
        ->assertStatus(422)
        ->assertJsonPath('code', 'INVALID_RESET_TOKEN');
});

it('rejects a wrong token', function () {
    $this->postJson('/api/v1/auth/reset-password', [...$this->valid, 'token' => 'wrong'])
        ->assertStatus(422)
        ->assertJsonPath('code', 'INVALID_RESET_TOKEN');

    expect(Hash::check('password', $this->user->fresh()->password))->toBeTrue();
});

it('rejects a token used with someone else\'s email', function () {
    $other = User::factory()->create();

    $this->postJson('/api/v1/auth/reset-password', [...$this->valid, 'email' => $other->email])
        ->assertStatus(422)
        ->assertJsonPath('code', 'INVALID_RESET_TOKEN');
});

it('rejects an unknown email', function () {
    $this->postJson('/api/v1/auth/reset-password', [...$this->valid, 'email' => 'nobody@example.com'])
        ->assertStatus(422)
        ->assertJsonPath('code', 'INVALID_RESET_TOKEN');
});

it('rejects an expired token', function () {
    $this->travel(31)->minutes();

    $this->postJson('/api/v1/auth/reset-password', $this->valid)
        ->assertStatus(422)
        ->assertJsonPath('code', 'INVALID_RESET_TOKEN');
});

it('rejects a weak password and keeps the old one', function () {
    $this->postJson('/api/v1/auth/reset-password', [...$this->valid, 'password' => 'weak'])
        ->assertStatus(422)
        ->assertJsonPath('code', 'VALIDATION_FAILED')
        ->assertJsonValidationErrors(['password']);

    expect(Hash::check('password', $this->user->fresh()->password))->toBeTrue();
});

it('rejects an empty payload', function () {
    $this->postJson('/api/v1/auth/reset-password', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['email', 'token', 'password']);
});
