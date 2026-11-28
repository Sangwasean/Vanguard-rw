<?php

use App\Enums\Role;
use App\Enums\ScoutApplicationStatus;
use App\Models\AthleteProfile;
use App\Models\ScoutApplication;
use App\Models\User;

function scoutApplicationPayload(array $overrides = []): array
{
    return array_replace([
        'organisation' => 'Remera Football Academy',
        'scout_role' => 'COACH',
        'phone' => '+250788123456',
        'reference' => 'FERWAFA-2026-114',
        'reason' => 'I coach the under-17 squad and recruit players for the academy.',
    ], $overrides);
}

describe('applying', function () {
    it('lets a scout submit an application that starts pending', function () {
        $scout = User::factory()->scout()->create();

        $this->withToken(bearerFor($scout))
            ->putJson('/api/v1/scout-application', scoutApplicationPayload())
            ->assertCreated()
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.organisation', 'Remera Football Academy');

        expect($scout->scoutApplication->status)->toBe(ScoutApplicationStatus::Pending);
    });

    it('shows the scout their application and status on their account', function () {
        $application = ScoutApplication::factory()->rejected('Club not found.')->create();
        $token = bearerFor($application->user);

        $this->withToken($token)
            ->getJson('/api/v1/scout-application')
            ->assertOk()
            ->assertJsonPath('data.status', 'rejected')
            ->assertJsonPath('data.rejection_reason', 'Club not found.');

        $this->withToken($token)
            ->getJson('/api/v1/me')
            ->assertJsonPath('data.scout_status', 'rejected');
    });

    it('returns no application before the scout applies', function () {
        $scout = User::factory()->scout()->create();

        $this->withToken(bearerFor($scout))
            ->getJson('/api/v1/scout-application')
            ->assertOk()
            ->assertJsonPath('data', null);
    });

    it('lets a rejected scout resubmit, which returns it to pending', function () {
        $application = ScoutApplication::factory()->rejected()->create();

        $this->withToken(bearerFor($application->user))
            ->putJson('/api/v1/scout-application', scoutApplicationPayload(['organisation' => 'APR FC Academy']))
            ->assertOk()
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.rejection_reason', null)
            ->assertJsonPath('data.organisation', 'APR FC Academy');

        expect(ScoutApplication::count())->toBe(1);
    });

    it('does not let an approved scout change their application', function () {
        $scout = User::factory()->approvedScout()->create();

        $this->withToken(bearerFor($scout))
            ->putJson('/api/v1/scout-application', scoutApplicationPayload(['organisation' => 'Other club']))
            ->assertStatus(409)
            ->assertJsonPath('code', 'SCOUT_APPLICATION_LOCKED');

        expect($scout->scoutApplication->fresh()->organisation)->toBe('Remera Football Academy');
    });

    it('validates the application', function () {
        $this->withToken(bearerFor(User::factory()->scout()->create()))
            ->putJson('/api/v1/scout-application', scoutApplicationPayload([
                'scout_role' => 'AGENT',
                'phone' => '12345',
                'reason' => 'short',
                'organisation' => '',
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['scout_role', 'phone', 'reason', 'organisation']);
    });

    it('is only for scout accounts', function (?Role $role) {
        $user = $role ? User::factory()->withRole($role)->create() : User::factory()->create();

        $this->withToken(bearerFor($user))
            ->putJson('/api/v1/scout-application', scoutApplicationPayload())
            ->assertForbidden();
    })->with(['guardian' => [Role::Guardian], 'club admin' => [Role::OrgAdmin], 'no role' => [null]]);
});

describe('reviewing', function () {
    beforeEach(function () {
        $this->admin = User::factory()->withRole(Role::SuperAdmin)->create();
        $this->adminToken = bearerFor($this->admin);
    });

    it('lists pending applications oldest first with the applicant', function () {
        $older = ScoutApplication::factory()->create(['updated_at' => now()->subDay()]);
        ScoutApplication::factory()->create();
        ScoutApplication::factory()->approved()->create();

        $this->withToken($this->adminToken)
            ->getJson('/api/v1/admin/scout-applications')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', $older->id)
            ->assertJsonPath('data.0.applicant.email', $older->user->email);
    });

    it('filters the queue by status', function () {
        ScoutApplication::factory()->create();
        $rejected = ScoutApplication::factory()->rejected()->create();

        $this->withToken($this->adminToken)
            ->getJson('/api/v1/admin/scout-applications?status=rejected')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $rejected->id);
    });

    it('approves a scout, who can then search athletes', function () {
        AthleteProfile::factory()->create();
        $application = ScoutApplication::factory()->create();

        $this->withToken($this->adminToken)
            ->postJson("/api/v1/admin/scout-applications/{$application->id}/approve")
            ->assertOk()
            ->assertJsonPath('data.status', 'approved');

        expect($application->fresh()->reviewed_by)->toBe($this->admin->id);

        resetAuth();

        $this->withToken(bearerFor($application->user))
            ->getJson('/api/v1/discover/athletes')
            ->assertOk()
            ->assertJsonCount(1, 'data');
    });

    it('rejects a scout with a reason', function () {
        $application = ScoutApplication::factory()->create();

        $this->withToken($this->adminToken)
            ->postJson("/api/v1/admin/scout-applications/{$application->id}/reject", ['reason' => 'We could not confirm the club.'])
            ->assertOk()
            ->assertJsonPath('data.status', 'rejected')
            ->assertJsonPath('data.rejection_reason', 'We could not confirm the club.');
    });

    it('requires a reason to reject', function () {
        $application = ScoutApplication::factory()->create();

        $this->withToken($this->adminToken)
            ->postJson("/api/v1/admin/scout-applications/{$application->id}/reject")
            ->assertStatus(422)
            ->assertJsonValidationErrors(['reason']);

        expect($application->fresh()->status)->toBe(ScoutApplicationStatus::Pending);
    });

    it('refuses to decide an application twice', function () {
        $application = ScoutApplication::factory()->approved()->create();

        $this->withToken($this->adminToken)
            ->postJson("/api/v1/admin/scout-applications/{$application->id}/reject", ['reason' => 'Changed my mind.'])
            ->assertStatus(409)
            ->assertJsonPath('code', 'SCOUT_APPLICATION_LOCKED');

        expect($application->fresh()->status)->toBe(ScoutApplicationStatus::Approved);
    });

    it('is only for platform admins', function (Role $role) {
        $application = ScoutApplication::factory()->create();
        $token = bearerFor(User::factory()->withRole($role)->create());

        $this->withToken($token)->getJson('/api/v1/admin/scout-applications')->assertForbidden();
        $this->withToken($token)->postJson("/api/v1/admin/scout-applications/{$application->id}/approve")->assertForbidden();

        expect($application->fresh()->status)->toBe(ScoutApplicationStatus::Pending);
    })->with([Role::Scout, Role::OrgAdmin, Role::Guardian]);
});

describe('access to athletes', function () {
    it('stops an unapproved scout opening a portfolio', function () {
        $athlete = AthleteProfile::factory()->create();
        $scout = ScoutApplication::factory()->create()->user;

        $this->withToken(bearerFor($scout))
            ->getJson("/api/v1/athletes/{$athlete->slug}")
            ->assertForbidden();
    });

    it('lets an approved scout open a portfolio', function () {
        $athlete = AthleteProfile::factory()->create();

        $this->withToken(bearerFor(User::factory()->approvedScout()->create()))
            ->getJson("/api/v1/athletes/{$athlete->slug}")
            ->assertOk();
    });

    it('removes access when an approved scout switches to a guardian account', function () {
        $scout = User::factory()->approvedScout()->create();
        $scout->account_type = Role::Guardian;
        $scout->save();

        expect($scout->fresh()->canViewTalent())->toBeFalse();
    });
});
