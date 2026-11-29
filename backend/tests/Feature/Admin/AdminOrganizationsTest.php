<?php

use App\Enums\Role;
use App\Models\AthleteProfile;
use App\Models\AthleteVerification;
use App\Models\Organization;
use App\Models\ScoutApplication;
use App\Models\User;

beforeEach(function () {
    $this->superAdmin = User::factory()->withRole(Role::SuperAdmin)->create();
});

it('gives platform admins real totals and the oldest pending items', function () {
    User::factory()->guardian()->count(2)->create();
    ScoutApplication::factory()->create();
    AthleteProfile::factory()->verified()->create();
    AthleteProfile::factory()->unpublished()->create();
    Organization::factory()->verified()->create();
    AthleteVerification::factory()->create();

    $this->withToken(bearerFor($this->superAdmin))
        ->getJson('/api/v1/admin/overview')
        ->assertOk()
        ->assertJsonPath('data.counts.pendingScoutApplications', 1)
        ->assertJsonPath('data.counts.pendingVerifications', 1)
        ->assertJsonPath('data.counts.usersByRole.SUPER_ADMIN', 1)
        ->assertJsonPath('data.counts.verifiedAthletes', 1)
        ->assertJsonPath('data.counts.organizations', 1)
        ->assertJsonPath('data.counts.verifiedOrganizations', 1)
        ->assertJsonCount(1, 'data.pendingScoutApplications')
        ->assertJsonCount(1, 'data.pendingVerifications');
});

it('keeps the admin endpoints for platform admins only', function (Role $role) {
    $token = bearerFor(User::factory()->withRole($role)->create());

    $this->withToken($token)->getJson('/api/v1/admin/overview')->assertForbidden();
    $this->withToken($token)->getJson('/api/v1/admin/organizations')->assertForbidden();
})->with([Role::OrgAdmin, Role::Guardian, Role::Scout, Role::EventOrganizer]);

it('lists every organization with its administrators', function () {
    $orgAdmin = User::factory()->withRole(Role::OrgAdmin)->create(['email' => 'coach@example.com']);
    $organization = Organization::factory()->administeredBy($orgAdmin)->create();

    $this->withToken(bearerFor($this->superAdmin))
        ->getJson('/api/v1/admin/organizations')
        ->assertOk()
        ->assertJsonPath('data.0.slug', $organization->slug)
        ->assertJsonPath('data.0.admins.0.email', 'coach@example.com');
});

it('verifies and unverifies an organization', function () {
    $organization = Organization::factory()->create();
    $token = bearerFor($this->superAdmin);

    $this->withToken($token)
        ->putJson("/api/v1/admin/organizations/{$organization->slug}/verification", ['verified' => true])
        ->assertOk()
        ->assertJsonPath('data.verified', true);

    $this->withToken($token)
        ->putJson("/api/v1/admin/organizations/{$organization->slug}/verification", ['verified' => false])
        ->assertJsonPath('data.verified', false);

    expect($organization->fresh()->verified_at)->toBeNull();
});
