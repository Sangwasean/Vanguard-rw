<?php

use App\Enums\Role;
use App\Enums\RosterStatus;
use App\Models\AthleteProfile;
use App\Models\Organization;
use App\Models\OrganizationRosterEntry;
use App\Models\User;

beforeEach(function () {
    $this->admin = User::factory()->withRole(Role::OrgAdmin)->create();
    $this->organization = Organization::factory()->administeredBy($this->admin)->create();
});

function inviteToRoster(string $token, Organization $organization, string $athleteSlug)
{
    return test()->withToken($token)->postJson("/api/v1/organizations/{$organization->slug}/roster", ['athleteSlug' => $athleteSlug]);
}

describe('inviting', function () {
    it('invites a published athlete as pending', function () {
        $athlete = AthleteProfile::factory()->create();

        inviteToRoster(bearerFor($this->admin), $this->organization, $athlete->slug)
            ->assertCreated()
            ->assertJsonPath('data.status', 'PENDING')
            ->assertJsonPath('data.athlete.slug', $athlete->slug);

        $this->getJson("/api/v1/organizations/{$this->organization->slug}")
            ->assertJsonPath('data.roster', [])
            ->assertJsonPath('data.rosterCount', 0);
    });

    it('rejects unpublished athletes and federations', function () {
        $draft = AthleteProfile::factory()->unpublished()->create();

        inviteToRoster(bearerFor($this->admin), $this->organization, $draft->slug)
            ->assertStatus(422)
            ->assertJsonValidationErrors(['athleteSlug']);

        $federation = Organization::factory()->federation()->administeredBy($this->admin)->create();

        inviteToRoster(bearerFor($this->admin), $federation, AthleteProfile::factory()->create()->slug)
            ->assertStatus(422)
            ->assertJsonValidationErrors(['athleteSlug']);
    });

    it('does not duplicate a pending or confirmed invitation', function (RosterStatus $status) {
        $entry = OrganizationRosterEntry::factory()->for($this->organization)->withStatus($status)->create();

        inviteToRoster(bearerFor($this->admin), $this->organization, $entry->athleteProfile->slug)
            ->assertStatus(422);
    })->with([RosterStatus::Pending, RosterStatus::Confirmed]);

    it('waits 30 days before inviting again after a decline', function () {
        $entry = OrganizationRosterEntry::factory()->for($this->organization)
            ->withStatus(RosterStatus::Declined)
            ->create(['responded_at' => now()->subDays(5)]);
        $token = bearerFor($this->admin);

        inviteToRoster($token, $this->organization, $entry->athleteProfile->slug)->assertStatus(422);

        $entry->forceFill(['responded_at' => now()->subDays(31)])->save();

        inviteToRoster($token, $this->organization, $entry->athleteProfile->slug)
            ->assertCreated()
            ->assertJsonPath('data.status', 'PENDING');
    });

    it('stops anyone but the organization’s admins inviting', function () {
        $athlete = AthleteProfile::factory()->create();

        inviteToRoster(bearerFor(User::factory()->approvedScout()->create()), $this->organization, $athlete->slug)
            ->assertForbidden();

        expect(OrganizationRosterEntry::count())->toBe(0);
    });
});

describe('guardian decisions', function () {
    it('lists invitations for the guardian’s own athletes only', function () {
        $mine = OrganizationRosterEntry::factory()->for($this->organization)->create();
        OrganizationRosterEntry::factory()->for($this->organization)->create();

        $this->withToken(bearerFor($mine->athleteProfile->owner))
            ->getJson('/api/v1/me/roster-invites')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', (string) $mine->id)
            ->assertJsonPath('data.0.organization.slug', $this->organization->slug);
    });

    it('lists a confirmed athlete publicly once the guardian accepts', function () {
        $athlete = AthleteProfile::factory()->aged(14)->create(['last_name' => 'Mukamana', 'village' => 'Ruhango']);
        $entry = OrganizationRosterEntry::factory()->for($this->organization)->for($athlete)->create();

        $this->withToken(bearerFor($athlete->owner))
            ->postJson("/api/v1/roster-invites/{$entry->id}/confirm")
            ->assertOk()
            ->assertJsonPath('data.status', 'CONFIRMED');

        $response = $this->getJson("/api/v1/organizations/{$this->organization->slug}")
            ->assertOk()
            ->assertJsonPath('data.rosterCount', 1)
            ->assertJsonPath('data.roster.0.slug', $athlete->slug)
            ->assertJsonPath('data.roster.0.lastName', 'M.')
            ->assertJsonPath('data.roster.0.age', 14);

        expect($response->json('data.roster.0'))->not->toHaveKeys(['dateOfBirth', 'village', 'cell', 'district', 'bio']);
    });

    it('shows an adult’s full name on the roster', function () {
        $athlete = AthleteProfile::factory()->aged(20)->create(['last_name' => 'Habimana']);
        OrganizationRosterEntry::factory()->for($this->organization)->for($athlete)->confirmed()->create();

        $this->getJson("/api/v1/organizations/{$this->organization->slug}")
            ->assertJsonPath('data.roster.0.lastName', 'Habimana');
    });

    it('keeps a declined athlete off the roster', function () {
        $entry = OrganizationRosterEntry::factory()->for($this->organization)->create();

        $this->withToken(bearerFor($entry->athleteProfile->owner))
            ->postJson("/api/v1/roster-invites/{$entry->id}/decline")
            ->assertOk()
            ->assertJsonPath('data.status', 'DECLINED');

        $this->getJson("/api/v1/organizations/{$this->organization->slug}")->assertJsonPath('data.roster', []);
    });

    it('lets the guardian leave a roster at any time', function () {
        $entry = OrganizationRosterEntry::factory()->for($this->organization)->confirmed()->create();

        $this->withToken(bearerFor($entry->athleteProfile->owner))
            ->postJson("/api/v1/roster-invites/{$entry->id}/leave")
            ->assertOk()
            ->assertJsonPath('data.status', 'REMOVED');

        $this->getJson("/api/v1/organizations/{$this->organization->slug}")->assertJsonPath('data.rosterCount', 0);
    });

    it('stops anyone else deciding for the athlete', function () {
        $entry = OrganizationRosterEntry::factory()->for($this->organization)->create();

        $this->withToken(bearerFor($this->admin))
            ->postJson("/api/v1/roster-invites/{$entry->id}/confirm")
            ->assertForbidden();

        expect($entry->fresh()->status)->toBe(RosterStatus::Pending);
    });

    it('refuses to answer an invitation twice', function () {
        $entry = OrganizationRosterEntry::factory()->for($this->organization)->withStatus(RosterStatus::Declined)->create();

        $this->withToken(bearerFor($entry->athleteProfile->owner))
            ->postJson("/api/v1/roster-invites/{$entry->id}/confirm")
            ->assertStatus(422);
    });
});

describe('admin roster view', function () {
    it('shows pending and confirmed entries and lets the admin remove one', function () {
        $pending = OrganizationRosterEntry::factory()->for($this->organization)->create();
        $confirmed = OrganizationRosterEntry::factory()->for($this->organization)->confirmed()->create();
        OrganizationRosterEntry::factory()->for($this->organization)->withStatus(RosterStatus::Removed)->create();
        $token = bearerFor($this->admin);

        $this->withToken($token)
            ->getJson("/api/v1/organizations/{$this->organization->slug}/roster")
            ->assertOk()
            ->assertJsonCount(2, 'data');

        $this->withToken($token)
            ->deleteJson("/api/v1/organizations/{$this->organization->slug}/roster/{$confirmed->id}")
            ->assertOk()
            ->assertJsonPath('data.status', 'REMOVED');

        expect($pending->fresh()->status)->toBe(RosterStatus::Pending);
    });

    it('cannot remove an entry that belongs to another organization', function () {
        $foreign = OrganizationRosterEntry::factory()->confirmed()->create();

        $this->withToken(bearerFor($this->admin))
            ->deleteJson("/api/v1/organizations/{$this->organization->slug}/roster/{$foreign->id}")
            ->assertNotFound();

        expect($foreign->fresh()->status)->toBe(RosterStatus::Confirmed);
    });
});
