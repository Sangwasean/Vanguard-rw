<?php

use App\Models\User;
use Illuminate\Support\Facades\Hash;

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->token = bearerFor($this->user);
    $this->valid = ['current_password' => 'password', 'new_password' => 'N3w!Password'];
});

it('changes the password and revokes every token', function () {
    $this->user->createToken('other-device');

    $this->withToken($this->token)->putJson('/api/v1/auth/change-password', $this->valid)
        ->assertOk()
        ->assertJsonPath('message', 'Your password has been changed. Proceed to log in again.');

    expect(Hash::check('N3w!Password', $this->user->fresh()->password))->toBeTrue()
        ->and($this->user->tokens()->count())->toBe(0);
});

it('makes the old token unusable and the new password work', function () {
    $this->withToken($this->token)->putJson('/api/v1/auth/change-password', $this->valid)->assertOk();

    $this->app['auth']->forgetGuards();
    $this->withToken($this->token)->getJson('/api/v1/me')->assertUnauthorized();

    $this->postJson('/api/v1/auth/login', [
        'email' => $this->user->email,
        'password' => 'N3w!Password',
    ])->assertOk();
});

it('rejects a wrong current password and changes nothing', function () {
    $this->withToken($this->token)
        ->putJson('/api/v1/auth/change-password', [...$this->valid, 'current_password' => 'wrong'])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['current_password']);

    expect(Hash::check('password', $this->user->fresh()->password))->toBeTrue()
        ->and($this->user->tokens()->count())->toBe(1);
});

it('rejects a weak new password', function () {
    $this->withToken($this->token)
        ->putJson('/api/v1/auth/change-password', [...$this->valid, 'new_password' => 'weak'])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['new_password']);
});

it('rejects an empty payload', function () {
    $this->withToken($this->token)->putJson('/api/v1/auth/change-password', [])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['current_password', 'new_password']);
});

it('requires authentication', function () {
    $this->putJson('/api/v1/auth/change-password', $this->valid)->assertUnauthorized();

    expect(Hash::check('password', $this->user->fresh()->password))->toBeTrue();
});
