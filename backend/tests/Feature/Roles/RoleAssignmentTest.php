<?php

use App\Enums\Role;
use App\Models\User;

it('gives a new account no role until onboarding', function () {
    $user = User::factory()->create();

    $this->withToken(bearerFor($user))
        ->getJson('/api/v1/me')
        ->assertOk()
        ->assertJsonPath('data.account_type', null);
});

it('assigns a role from the onboarding goal', function (string $goal, Role $role) {
    $user = User::factory()->create();

    $this->withToken(bearerFor($user))
        ->putJson('/api/v1/onboarding', ['goal' => $goal])
        ->assertOk()
        ->assertJsonPath('data.account_type', $role->value)
        ->assertJsonPath('data.is_onboarded', true);

    expect($user->fresh()->account_type)->toBe($role);
})->with([
    'own profile' => ['my_profile', Role::Guardian],
    'child profile' => ['manage_athlete', Role::Guardian],
    'events' => ['organize', Role::Guardian],
    'discover' => ['discover', Role::Scout],
]);

it('lets a user switch between the roles they may choose', function () {
    $user = User::factory()->scout()->create();

    $this->withToken(bearerFor($user))
        ->putJson('/api/v1/onboarding', ['goal' => 'manage_athlete'])
        ->assertOk();

    expect($user->fresh()->account_type)->toBe(Role::Guardian);
});

it('never replaces a role an administrator granted', function (Role $grantedRole) {
    $user = User::factory()->withRole($grantedRole)->create();

    $this->withToken(bearerFor($user))
        ->putJson('/api/v1/onboarding', ['goal' => 'discover'])
        ->assertOk()
        ->assertJsonPath('data.account_type', $grantedRole->value);
})->with([Role::SuperAdmin, Role::OrgAdmin, Role::EventOrganizer]);

it('does not expose secrets on the account endpoint', function () {
    $user = User::factory()->withVerificationToken('secret-token')->create();

    $response = $this->withToken(bearerFor($user))->getJson('/api/v1/me')->assertOk();

    expect($response->json('data'))->not->toHaveKeys([
        'password',
        'email_verification_token_hash',
        'email_verification_token_expires_at',
    ]);
});

it('grants any role from the console', function () {
    $user = User::factory()->guardian()->create();

    $this->artisan('users:assign-role', ['email' => $user->email, 'role' => 'super_admin'])
        ->expectsOutputToContain('SUPER_ADMIN')
        ->assertSuccessful();

    expect($user->fresh()->account_type)->toBe(Role::SuperAdmin);
});

it('rejects an unknown role or account from the console', function () {
    $user = User::factory()->create();

    $this->artisan('users:assign-role', ['email' => $user->email, 'role' => 'owner'])->assertFailed();
    $this->artisan('users:assign-role', ['email' => 'nobody@example.com', 'role' => 'SCOUT'])->assertFailed();

    expect($user->fresh()->account_type)->toBeNull();
});
