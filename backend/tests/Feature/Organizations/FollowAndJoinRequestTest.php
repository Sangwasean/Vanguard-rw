<?php

use App\Enums\Role;
use App\Enums\RosterInitiator;
use App\Enums\RosterStatus;
use App\Models\AthleteProfile;
use App\Models\Organization;
use App\Models\OrganizationRosterEntry;
use App\Models\User;

beforeEach(function () {
    $this->orgAdmin = User::factory()->withRole(Role::OrgAdmin)->create();
    $this->organization = Organization::factory()->administeredBy($this->orgAdmin)->create();
});

describe('following', function () {
    it('follows and unfollows, and counts followers publicly', function () {
        $user = User::factory()->guardian()->create();
        $token = bearerFor($user);
        $slug = $this->organization->slug;

        $this->withToken($token)->postJson("/api/v1/organizations/{$slug}/follow")
            ->assertOk()
            ->assertJsonPath('data.following', true)
            ->assertJsonPath('data.followers', 1);

        $this->withToken($token)->postJson("/api/v1/organizations/{$slug}/follow")
            ->assertJsonPath('data.followers', 1);

        $this->withToken($token)->getJson('/api/v1/me/followed-organizations')
            ->assertJsonPath('data', [$slug]);

        resetAuth();
        $this->getJson("/api/v1/organizations/{$slug}")->assertJsonPath('data.followers', 1);
        $this->getJson('/api/v1/organizations')->assertJsonPath('data.0.followers', 1);

        $this->withToken($token)->deleteJson("/api/v1/organizations/{$slug}/follow")
            ->assertJsonPath('data.following', false)
            ->assertJsonPath('data.followers', 0);
    });

    it('requires sign-in to follow', function () {
        $this->postJson("/api/v1/organizations/{$this->organization->slug}/follow")->assertUnauthorized();
    });

    it('never exposes who the followers are', function () {
        $this->organization->followers()->attach(User::factory()->create());

        $response = $this->getJson("/api/v1/organizations/{$this->organization->slug}")->assertOk();

        expect(json_encode($response->json('data')))->not->toContain('@');
    });
});

describe('join requests', function () {
    it('lets a guardian ask for their athlete to join, and the club accept', function () {
        $athlete = AthleteProfile::factory()->create();

        $entryId = $this->withToken(bearerFor($athlete->owner))
            ->postJson("/api/v1/organizations/{$this->organization->slug}/join-requests", ['athleteSlug' => $athlete->slug])
            ->assertCreated()
            ->assertJsonPath('data.status', 'PENDING')
            ->assertJsonPath('data.initiatedBy', 'GUARDIAN')
            ->json('data.id');

        resetAuth();

        $this->withToken(bearerFor($this->orgAdmin))
            ->getJson("/api/v1/organizations/{$this->organization->slug}/roster")
            ->assertJsonPath('data.0.initiatedBy', 'GUARDIAN');

        $this->withToken(bearerFor($this->orgAdmin))
            ->postJson("/api/v1/organizations/{$this->organization->slug}/roster/{$entryId}/accept")
            ->assertOk()
            ->assertJsonPath('data.status', 'CONFIRMED');

        $this->getJson("/api/v1/organizations/{$this->organization->slug}")->assertJsonPath('data.rosterCount', 1);
    });

    it('only lets the owner request for their own published athlete', function () {
        $athlete = AthleteProfile::factory()->create();
        $draft = AthleteProfile::factory()->unpublished()->create();

        $this->withToken(bearerFor(User::factory()->guardian()->create()))
            ->postJson("/api/v1/organizations/{$this->organization->slug}/join-requests", ['athleteSlug' => $athlete->slug])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['athleteSlug']);

        resetAuth();

        $this->withToken(bearerFor($draft->owner))
            ->postJson("/api/v1/organizations/{$this->organization->slug}/join-requests", ['athleteSlug' => $draft->slug])
            ->assertStatus(422);

        expect(OrganizationRosterEntry::count())->toBe(0);
    });

    it('does not let a guardian accept their own request', function () {
        $entry = OrganizationRosterEntry::factory()->for($this->organization)->create(['initiated_by' => RosterInitiator::Guardian]);

        $this->withToken(bearerFor($entry->athleteProfile->owner))
            ->postJson("/api/v1/roster-invites/{$entry->id}/confirm")
            ->assertStatus(422);

        expect($entry->fresh()->status)->toBe(RosterStatus::Pending);
    });

    it('lets the guardian withdraw a pending request', function () {
        $entry = OrganizationRosterEntry::factory()->for($this->organization)->create(['initiated_by' => RosterInitiator::Guardian]);

        $this->withToken(bearerFor($entry->athleteProfile->owner))
            ->postJson("/api/v1/roster-invites/{$entry->id}/decline")
            ->assertOk()
            ->assertJsonPath('data.status', 'REMOVED');
    });

    it('stops a club accepting its own invitation or other clubs deciding', function () {
        $invitation = OrganizationRosterEntry::factory()->for($this->organization)->create();
        $otherAdmin = User::factory()->withRole(Role::OrgAdmin)->create();
        Organization::factory()->administeredBy($otherAdmin)->create();
        $request = OrganizationRosterEntry::factory()->for($this->organization)->create(['initiated_by' => RosterInitiator::Guardian]);

        $this->withToken(bearerFor($this->orgAdmin))
            ->postJson("/api/v1/organizations/{$this->organization->slug}/roster/{$invitation->id}/accept")
            ->assertStatus(422);

        resetAuth();

        $this->withToken(bearerFor($otherAdmin))
            ->postJson("/api/v1/organizations/{$this->organization->slug}/roster/{$request->id}/accept")
            ->assertForbidden();
    });

    it('blocks asking again soon after the club declined', function () {
        $athlete = AthleteProfile::factory()->create();
        OrganizationRosterEntry::factory()->for($this->organization)->for($athlete)->create([
            'status' => RosterStatus::Declined,
            'responded_at' => now()->subDays(3),
            'initiated_by' => RosterInitiator::Guardian,
        ]);

        $this->withToken(bearerFor($athlete->owner))
            ->postJson("/api/v1/organizations/{$this->organization->slug}/join-requests", ['athleteSlug' => $athlete->slug])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['athleteSlug']);
    });

    it('refuses join requests to federations', function () {
        $federation = Organization::factory()->federation()->create();
        $athlete = AthleteProfile::factory()->create();

        $this->withToken(bearerFor($athlete->owner))
            ->postJson("/api/v1/organizations/{$federation->slug}/join-requests", ['athleteSlug' => $athlete->slug])
            ->assertStatus(422);
    });
});
