<?php

use App\Enums\ContactRequestStatus;
use App\Models\ContactRequest;
use App\Models\ScoutApplication;
use App\Models\User;

describe('public scout profiles', function () {
    it('shows an approved scout to any signed-in member without contact details', function () {
        $scout = User::factory()->approvedScout()->create(['first_name' => 'Patrick', 'last_name' => 'Nkurunziza']);
        $scout->scoutApplication->update(['bio' => 'Scout for Remera.', 'sports' => ['SOCCER'], 'districts' => ['Gasabo']]);
        ContactRequest::factory()->create(['requester_id' => $scout->id, 'status' => ContactRequestStatus::Approved]);

        $this->withToken(bearerFor(User::factory()->guardian()->create()))
            ->getJson("/api/v1/scouts/{$scout->id}")
            ->assertOk()
            ->assertJsonPath('data.name', 'Patrick Nkurunziza')
            ->assertJsonPath('data.verified', true)
            ->assertJsonPath('data.bio', 'Scout for Remera.')
            ->assertJsonPath('data.sports', ['SOCCER'])
            ->assertJsonPath('data.districts', ['Gasabo'])
            ->assertJsonPath('data.approvedContactRequests', 1)
            ->assertJsonPath('data.isMe', false)
            ->assertJsonMissingPath('data.phone')
            ->assertJsonMissingPath('data.email')
            ->assertJsonMissingPath('data.reference');
    });

    it('hides scouts who are not approved, and other accounts', function () {
        $pending = User::factory()->scout()->has(ScoutApplication::factory(), 'scoutApplication')->create();
        $guardian = User::factory()->guardian()->create();
        $viewer = User::factory()->guardian()->create();

        $this->withToken(bearerFor($viewer))->getJson("/api/v1/scouts/{$pending->id}")->assertNotFound();
        $this->withToken(bearerFor($viewer))->getJson("/api/v1/scouts/{$guardian->id}")->assertNotFound();
    });

    it('lets a pending scout preview their own profile', function () {
        $pending = User::factory()->scout()->has(ScoutApplication::factory(), 'scoutApplication')->create();

        $this->withToken(bearerFor($pending))
            ->getJson("/api/v1/scouts/{$pending->id}")
            ->assertOk()
            ->assertJsonPath('data.verified', false)
            ->assertJsonPath('data.isMe', true);
    });

    it('requires sign-in', function () {
        $scout = User::factory()->approvedScout()->create();

        $this->getJson("/api/v1/scouts/{$scout->id}")->assertUnauthorized();
    });

    it('lets a scout edit their bio, sports and districts', function () {
        $scout = User::factory()->approvedScout()->create();

        $this->withToken(bearerFor($scout))
            ->putJson('/api/v1/me/scout-profile', ['bio' => 'Basketball scout.', 'sports' => ['BASKETBALL'], 'districts' => ['Huye', 'Musanze']])
            ->assertOk()
            ->assertJsonPath('data.sports', ['BASKETBALL'])
            ->assertJsonPath('data.districts', ['Huye', 'Musanze']);

        expect($scout->scoutApplication->fresh()->bio)->toBe('Basketball scout.');
    });

    it('rejects unknown sports and districts', function () {
        $scout = User::factory()->approvedScout()->create();

        $this->withToken(bearerFor($scout))
            ->putJson('/api/v1/me/scout-profile', ['sports' => ['CRICKET'], 'districts' => ['Atlantis']])
            ->assertJsonValidationErrors('sports.0');

        $this->withToken(bearerFor($scout))
            ->putJson('/api/v1/me/scout-profile', ['sports' => [], 'districts' => ['Atlantis']])
            ->assertJsonValidationErrors('districts.0');
    });

    it('is only editable by scouts', function () {
        $this->withToken(bearerFor(User::factory()->guardian()->create()))
            ->putJson('/api/v1/me/scout-profile', ['sports' => [], 'districts' => []])
            ->assertForbidden();
    });
});
