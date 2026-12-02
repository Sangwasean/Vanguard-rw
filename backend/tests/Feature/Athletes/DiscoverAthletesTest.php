<?php

use App\Enums\Role;
use App\Models\AthleteProfile;
use App\Models\Organization;
use App\Models\ScoutApplication;
use App\Models\User;

beforeEach(function () {
    $this->scoutToken = bearerFor(User::factory()->approvedScout()->create());
});

function discover(string $token, array $query = [])
{
    return test()->withToken($token)->getJson('/api/v1/discover/athletes?'.http_build_query($query));
}

it('lets approved scouts, verified organisations and platform admins search', function (Role $role) {
    AthleteProfile::factory()->create();
    $user = $role === Role::Scout
        ? User::factory()->approvedScout()->create()
        : User::factory()->withRole($role)->create();
    if ($role === Role::OrgAdmin) {
        Organization::factory()->verified()->administeredBy($user)->create();
    }

    discover(bearerFor($user))
        ->assertOk()
        ->assertJsonCount(1, 'data');
})->with([Role::Scout, Role::OrgAdmin, Role::SuperAdmin]);

it('refuses admins of unverified organisations', function () {
    $admin = User::factory()->withRole(Role::OrgAdmin)->create();
    Organization::factory()->administeredBy($admin)->create();

    discover(bearerFor($admin))->assertForbidden();
});

it('refuses scouts an administrator has not approved', function (string $state) {
    AthleteProfile::factory()->create();
    $scout = match ($state) {
        'no application' => User::factory()->scout()->create(),
        'pending' => ScoutApplication::factory()->create()->user,
        'rejected' => ScoutApplication::factory()->rejected()->create()->user,
    };

    discover(bearerFor($scout))
        ->assertForbidden()
        ->assertJsonPath('code', 'SCOUT_NOT_APPROVED');
})->with(['no application', 'pending', 'rejected']);

it('refuses everyone else', function (?Role $role) {
    $user = $role ? User::factory()->withRole($role)->create() : User::factory()->create();

    discover(bearerFor($user))
        ->assertForbidden()
        ->assertJsonPath('code', 'ROLE_NOT_PERMITTED');
})->with([
    'guardian' => [Role::Guardian],
    'event organiser' => [Role::EventOrganizer],
    'no role' => [null],
]);

it('requires sign-in', function () {
    $this->getJson('/api/v1/discover/athletes')->assertUnauthorized();
});

it('returns only published profiles, verified first', function () {
    AthleteProfile::factory()->unpublished()->create();
    $unverified = AthleteProfile::factory()->create();
    $verified = AthleteProfile::factory()->verified()->create();

    discover($this->scoutToken)
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.slug', $verified->slug)
        ->assertJsonPath('data.1.slug', $unverified->slug)
        ->assertJsonPath('meta.total', 2);
});

it('hides minors’ private details in results', function () {
    AthleteProfile::factory()->aged(13)->create(['last_name' => 'Ingabire', 'village' => 'Ruhango']);

    $response = discover($this->scoutToken)->assertOk()->assertJsonPath('data.0.lastName', 'I.');

    expect($response->json('data.0'))->not->toHaveKeys(['dateOfBirth', 'village', 'cell']);
});

it('filters by sport and position', function () {
    $striker = AthleteProfile::factory()->playing('SOCCER', 'ST')->create();
    AthleteProfile::factory()->playing('SOCCER', 'GK')->create();
    AthleteProfile::factory()->playing('BASKETBALL', 'PG')->create();

    discover($this->scoutToken, ['sport' => 'SOCCER'])->assertJsonCount(2, 'data');

    discover($this->scoutToken, ['sport' => 'SOCCER', 'positions' => ['ST', 'CF']])
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.slug', $striker->slug);
});

it('filters by age range using the date of birth', function () {
    AthleteProfile::factory()->aged(12)->create();
    $fifteen = AthleteProfile::factory()->aged(15)->create();
    AthleteProfile::factory()->aged(19)->create();

    discover($this->scoutToken, ['age_min' => 14, 'age_max' => 16])
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.slug', $fifteen->slug);
});

it('filters by location and verification', function () {
    $verifiedInKicukiro = AthleteProfile::factory()->verified()->create(['district' => 'Kicukiro']);
    AthleteProfile::factory()->create(['district' => 'Kicukiro']);
    AthleteProfile::factory()->verified()->create(['district' => 'Gasabo']);

    discover($this->scoutToken, ['district' => 'Kicukiro', 'verified' => 1])
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.slug', $verifiedInKicukiro->slug);
});

it('searches minors by first name only', function () {
    AthleteProfile::factory()->aged(14)->create(['first_name' => 'Divine', 'last_name' => 'Niyonsaba']);
    $adult = AthleteProfile::factory()->aged(21)->create(['first_name' => 'Kevin', 'last_name' => 'Niyonsaba']);

    discover($this->scoutToken, ['q' => 'divine'])->assertJsonCount(1, 'data');

    discover($this->scoutToken, ['q' => 'niyonsaba'])
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.slug', $adult->slug);
});

it('paginates results', function () {
    AthleteProfile::factory()->count(3)->create();

    discover($this->scoutToken, ['per_page' => 2])
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('meta.last_page', 2);
});

it('rejects invalid filters', function () {
    discover($this->scoutToken, ['sport' => 'CRICKET', 'age_min' => 30, 'per_page' => 500])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['sport', 'age_min', 'per_page']);
});
