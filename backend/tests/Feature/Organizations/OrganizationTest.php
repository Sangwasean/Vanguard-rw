<?php

use App\Enums\Role;
use App\Models\Organization;
use App\Models\OrganizationAnnouncement;
use App\Models\User;

function organizationPayload(array $overrides = []): array
{
    return array_replace([
        'name' => 'Remera Football Academy',
        'type' => 'ACADEMY',
        'sports' => ['SOCCER'],
        'province' => 'City of Kigali',
        'district' => 'Gasabo',
        'sector' => 'Gisozi',
        'founded' => 2012,
        'description' => 'Youth football academy.',
        'ageGroups' => ['U14', 'U16'],
        'schedule' => 'Mon, Wed 15:30',
        'facilities' => 'Grass pitch',
    ], $overrides);
}

describe('public directory', function () {
    it('lists organizations verified first, with roster counts', function () {
        $unverified = Organization::factory()->create(['name' => 'Alpha Club']);
        $verified = Organization::factory()->verified()->create(['name' => 'Zulu Academy']);

        $this->getJson('/api/v1/organizations')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.slug', $verified->slug)
            ->assertJsonPath('data.0.verified', true)
            ->assertJsonPath('data.0.rosterCount', 0)
            ->assertJsonPath('data.1.slug', $unverified->slug);
    });

    it('shows an organization page with announcements', function () {
        $organization = Organization::factory()->create();
        OrganizationAnnouncement::factory()->for($organization)->create(['body' => 'Open tryout on Saturday.']);

        $this->getJson("/api/v1/organizations/{$organization->slug}")
            ->assertOk()
            ->assertJsonPath('data.name', $organization->name)
            ->assertJsonPath('data.type', 'ACADEMY')
            ->assertJsonPath('data.ageGroups', ['U14', 'U16'])
            ->assertJsonPath('data.announcements.0.body', 'Open tryout on Saturday.')
            ->assertJsonPath('data.roster', []);
    });

    it('returns not found for an unknown organization', function () {
        $this->getJson('/api/v1/organizations/nowhere')->assertNotFound();
    });
});

describe('creating', function () {
    it('lets a platform admin create an organization and appoint its admin', function () {
        $superAdmin = User::factory()->withRole(Role::SuperAdmin)->create();
        $future = User::factory()->guardian()->create();

        $response = $this->withToken(bearerFor($superAdmin))
            ->postJson('/api/v1/organizations', organizationPayload(['adminEmail' => $future->email]))
            ->assertCreated()
            ->assertJsonPath('data.slug', 'remera-football-academy');

        $organization = Organization::firstWhere('slug', $response->json('data.slug'));

        expect($organization->isAdministeredBy($future))->toBeTrue()
            ->and($future->fresh()->account_type)->toBe(Role::OrgAdmin);
    });

    it('gives a second organization with the same name a different slug', function () {
        Organization::factory()->create(['slug' => 'remera-football-academy']);
        $superAdmin = User::factory()->withRole(Role::SuperAdmin)->create();

        $response = $this->withToken(bearerFor($superAdmin))
            ->postJson('/api/v1/organizations', organizationPayload(['adminEmail' => $superAdmin->email]))
            ->assertCreated();

        expect($response->json('data.slug'))->not->toBe('remera-football-academy')
            ->and($superAdmin->fresh()->account_type)->toBe(Role::SuperAdmin);
    });

    it('lets a verified organization admin create and manage their own organization', function () {
        $admin = User::factory()->withRole(Role::OrgAdmin)->create();

        $this->withToken(bearerFor($admin))
            ->postJson('/api/v1/organizations', organizationPayload())
            ->assertCreated();

        expect(Organization::sole()->admins()->sole()->id)->toBe($admin->id);
    });

    it('forbids organization creation for other roles', function (Role $role) {
        $user = User::factory()->withRole($role)->create();
        $this->withToken(bearerFor($user))
            ->postJson('/api/v1/organizations', organizationPayload())
            ->assertForbidden();

        expect(Organization::count())->toBe(0);
    })->with([Role::Guardian, Role::Scout, Role::EventOrganizer]);

    it('validates the details and the location', function () {
        $superAdmin = User::factory()->withRole(Role::SuperAdmin)->create();

        $this->withToken(bearerFor($superAdmin))
            ->postJson('/api/v1/organizations', organizationPayload([
                'type' => 'GYM',
                'district' => 'Huye',
                'adminEmail' => 'nobody@example.com',
            ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['type', 'adminEmail']);

        $this->withToken(bearerFor($superAdmin))
            ->postJson('/api/v1/organizations', organizationPayload(['district' => 'Huye', 'adminEmail' => $superAdmin->email]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['district']);
    });
});

describe('managing', function () {
    it('lets an organization admin update details and post announcements', function () {
        $admin = User::factory()->withRole(Role::OrgAdmin)->create();
        $organization = Organization::factory()->administeredBy($admin)->create();
        $token = bearerFor($admin);

        $this->withToken($token)
            ->putJson("/api/v1/organizations/{$organization->slug}", organizationPayload(['schedule' => 'Daily 16:00']))
            ->assertOk()
            ->assertJsonPath('data.schedule', 'Daily 16:00')
            ->assertJsonPath('data.slug', $organization->slug);

        $announcementId = $this->withToken($token)
            ->postJson("/api/v1/organizations/{$organization->slug}/announcements", ['body' => '  Kit collection on Friday.  '])
            ->assertCreated()
            ->assertJsonPath('data.body', 'Kit collection on Friday.')
            ->json('data.id');

        $this->withToken($token)
            ->deleteJson("/api/v1/organizations/{$organization->slug}/announcements/{$announcementId}")
            ->assertNoContent();

        expect($organization->announcements()->count())->toBe(0);
    });

    it('stops admins of other organizations', function () {
        $organization = Organization::factory()->administeredBy()->create();
        $otherAdmin = User::factory()->withRole(Role::OrgAdmin)->create();
        Organization::factory()->administeredBy($otherAdmin)->create();
        $token = bearerFor($otherAdmin);

        $this->withToken($token)
            ->putJson("/api/v1/organizations/{$organization->slug}", organizationPayload())
            ->assertForbidden();

        $this->withToken($token)
            ->postJson("/api/v1/organizations/{$organization->slug}/announcements", ['body' => 'Hijack'])
            ->assertForbidden();
    });

    it('does not delete another organization’s announcement through this one', function () {
        $admin = User::factory()->withRole(Role::OrgAdmin)->create();
        $organization = Organization::factory()->administeredBy($admin)->create();
        $foreign = OrganizationAnnouncement::factory()->create();

        $this->withToken(bearerFor($admin))
            ->deleteJson("/api/v1/organizations/{$organization->slug}/announcements/{$foreign->id}")
            ->assertNotFound();

        expect($foreign->fresh())->not->toBeNull();
    });

    it('lists the organizations an admin manages', function () {
        $admin = User::factory()->withRole(Role::OrgAdmin)->create();
        $mine = Organization::factory()->administeredBy($admin)->create();
        Organization::factory()->administeredBy()->create();

        $this->withToken(bearerFor($admin))
            ->getJson('/api/v1/me/organizations')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.slug', $mine->slug);
    });
});
