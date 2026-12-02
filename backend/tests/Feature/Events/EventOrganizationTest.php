<?php

use App\Enums\Role;
use App\Models\AthleteProfile;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\User;

function organizationEventPayload(array $overrides = []): array
{
    $start = now()->addDays(10)->setTime(9, 0);

    return array_replace_recursive([
        'type' => 'TRYOUT',
        'visibility' => 'PUBLIC',
        'sport' => 'SOCCER',
        'title' => 'Gasabo U-15 open tryout',
        'description' => 'Bring boots and water. Small-sided games, then a full match.',
        'startsAt' => $start->toIso8601String(),
        'endsAt' => $start->copy()->addHours(3)->toIso8601String(),
        'feeRwf' => 0,
        'capacity' => 30,
        'minAge' => 12,
        'maxAge' => 15,
        'hostName' => 'Gisozi Football Academy',
        'location' => ['province' => 'City of Kigali', 'district' => 'Gasabo'],
        'venueName' => 'Gisozi pitch',
        'lat' => -1.92,
        'lng' => 30.06,
    ], $overrides);
}

it('lets a host organisation admin read registrations for an event another admin created', function () {
    $creator = User::factory()->withRole(Role::OrgAdmin)->create();
    $admin = User::factory()->withRole(Role::OrgAdmin)->create();
    $club = Organization::factory()->administeredBy($creator)->administeredBy($admin)->create();
    $event = Event::factory()->for($club, 'organization')->for($creator, 'organizer')->create(['visibility' => 'INVITE_ONLY']);
    $athlete = AthleteProfile::factory()->aged(15)->create(['first_name' => 'Aline', 'last_name' => 'Uwimana']);
    EventRegistration::factory()->for($event)->for($athlete)->create();
    EventRegistration::factory()->create();

    $this->withToken(bearerFor($admin))
        ->getJson("/api/v1/me/events?organization={$club->slug}")
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', (string) $event->id);
    $this->getJson("/api/v1/events/{$event->id}")
        ->assertOk()->assertJsonPath('canViewHostRegistrations', true)->assertJsonPath('data.isOrganizer', false);
    $this->getJson("/api/v1/events/{$event->id}/athletes")
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Aline U.')
        ->assertJsonMissingPath('data.0.code')->assertJsonMissingPath('data.0.token');
    $this->getJson("/api/v1/events/{$event->id}/attendees")->assertForbidden();
});

it('keeps the host registration list and event dashboard private', function () {
    $club = Organization::factory()->create();
    $event = Event::factory()->for($club, 'organization')->create(['visibility' => 'INVITE_ONLY']);
    $outsider = User::factory()->withRole(Role::OrgAdmin)->create();

    $this->getJson("/api/v1/events/{$event->id}/athletes")->assertUnauthorized();
    $this->withToken(bearerFor($outsider))->getJson("/api/v1/events/{$event->id}/athletes")->assertForbidden();
    $this->getJson("/api/v1/me/events?organization={$club->slug}")->assertForbidden();
    resetAuth();

    $this->withToken(bearerFor(User::factory()->approvedScout()->create()))
        ->getJson("/api/v1/events/{$event->id}/athletes")->assertForbidden();
});

it('lets a club admin host an event as their club', function () {
    $admin = User::factory()->withRole(Role::OrgAdmin)->create();
    $club = Organization::factory()->administeredBy($admin)->create();

    $this->withToken(bearerFor($admin))
        ->postJson('/api/v1/events', organizationEventPayload(['organizationSlug' => $club->slug]))
        ->assertCreated()
        ->assertJsonPath('data.organization.slug', $club->slug)
        ->assertJsonPath('data.organization.name', $club->name);

    expect(Event::sole()->organization_id)->toBe($club->id);
});

it('refuses to host an event as a club the user does not manage', function () {
    $admin = User::factory()->withRole(Role::OrgAdmin)->create();
    $otherClub = Organization::factory()->administeredBy()->create();

    $this->withToken(bearerFor($admin))
        ->postJson('/api/v1/events', organizationEventPayload(['organizationSlug' => $otherClub->slug]))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['organizationSlug']);

    expect(Event::count())->toBe(0);
});

it('lets a platform admin host an event as any club', function () {
    $club = Organization::factory()->create();

    $this->withToken(bearerFor(User::factory()->withRole(Role::SuperAdmin)->create()))
        ->postJson('/api/v1/events', organizationEventPayload(['organizationSlug' => $club->slug]))
        ->assertCreated()
        ->assertJsonPath('data.organization.slug', $club->slug);
});

it('keeps organiser events unlinked when no club is chosen', function () {
    $this->withToken(bearerFor(User::factory()->withRole(Role::EventOrganizer)->create()))
        ->postJson('/api/v1/events', organizationEventPayload())
        ->assertCreated()
        ->assertJsonPath('data.organization', null);
});

it('changes or removes the hosting club when the event is edited', function () {
    $admin = User::factory()->withRole(Role::OrgAdmin)->create();
    $club = Organization::factory()->administeredBy($admin)->create();
    $event = Event::factory()->create(['organizer_id' => $admin->id, 'organization_id' => $club->id]);

    $this->withToken(bearerFor($admin))
        ->putJson("/api/v1/events/{$event->id}", organizationEventPayload())
        ->assertOk()
        ->assertJsonPath('data.organization', null);

    expect($event->fresh()->organization_id)->toBeNull();
});

it('filters the public list to one club’s upcoming events', function () {
    $club = Organization::factory()->create();
    $clubEvent = Event::factory()->create(['organization_id' => $club->id]);
    Event::factory()->create();
    Event::factory()->past()->create(['organization_id' => $club->id]);

    $this->getJson("/api/v1/events?organization={$club->slug}")
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', (string) $clubEvent->id)
        ->assertJsonPath('data.0.organization.slug', $club->slug);
});

it('unlinks events when their club is deleted', function () {
    $club = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $club->id]);

    $club->delete();

    expect($event->fresh())->not->toBeNull()
        ->and($event->fresh()->organization_id)->toBeNull();
});
