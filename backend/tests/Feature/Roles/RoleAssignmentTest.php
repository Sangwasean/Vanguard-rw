<?php

use App\Enums\Role;
use App\Models\User;
use Illuminate\Support\Carbon;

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
    'discover' => ['discover', Role::Scout],
    'coach' => ['coach', Role::Coach],
    'club or academy' => ['create_club_academy', Role::OrgAdmin],
    'organization' => ['create_organization', Role::OrgAdmin],
    'registrar' => ['registrar', Role::Registrar],
]);

it('assigns an athlete or guardian role when publishing the first athlete profile', function (string $goal, Role $role, int $age) {
    $user = User::factory()->create();

    $this->withToken(bearerFor($user))
        ->postJson('/api/v1/onboarding/athlete-profile', [
            'goal' => $goal,
            'firstName' => 'Grace',
            'lastName' => 'Ingabire',
            'dateOfBirth' => Carbon::today('Africa/Kigali')->subYears($age)->toDateString(),
            'gender' => 'FEMALE',
            'location' => ['province' => 'City of Kigali', 'district' => 'Gasabo'],
            'sports' => [['sport' => 'VOLLEYBALL', 'isPrimary' => true]],
            'guardianRelationship' => $role === Role::Guardian ? 'parent' : null,
            'consent' => true,
        ])
        ->assertOk()
        ->assertJsonPath('data.account_type', $role->value)
        ->assertJsonPath('data.is_onboarded', true);

    expect($user->fresh()->account_type)->toBe($role)
        ->and($user->athleteProfiles()->sole()->isPublished())->toBeTrue();
})->with([
    'own profile' => ['my_profile', Role::Athlete, 20],
    'child profile' => ['manage_athlete', Role::Guardian, 14],
]);

it('lets a user switch between self-assignable roles', function (Role $previousRole) {
    $user = User::factory()->withRole($previousRole)->create();

    $this->withToken(bearerFor($user))
        ->putJson('/api/v1/onboarding', ['goal' => 'coach'])
        ->assertOk();

    expect($user->fresh()->account_type)->toBe(Role::Coach);
})->with([Role::Scout, Role::OrgAdmin]);

it('never replaces a role reserved for administrators to grant', function (Role $grantedRole) {
    $user = User::factory()->withRole($grantedRole)->create();

    $this->withToken(bearerFor($user))
        ->putJson('/api/v1/onboarding', ['goal' => 'discover'])
        ->assertOk()
        ->assertJsonPath('data.account_type', $grantedRole->value);
})->with([Role::SuperAdmin, Role::EventOrganizer]);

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
