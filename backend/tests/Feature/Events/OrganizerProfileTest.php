<?php

use App\Enums\Role;
use App\Models\Event;
use App\Models\User;

describe('event organiser profiles', function () {
    it('shows an organiser and their upcoming public events to anyone, without contact details', function () {
        $organizer = User::factory()->withRole(Role::EventOrganizer)->create(['first_name' => 'Eric', 'last_name' => 'Ndayisaba']);
        $organizer->organizerProfile()->create(['organisation' => 'Lake Kivu YSA', 'bio' => 'Camps and tryouts.', 'sports' => ['SOCCER'], 'districts' => ['Gasabo']]);
        $upcoming = Event::factory()->create(['organizer_id' => $organizer->id, 'title' => 'Gasabo tryout']);
        Event::factory()->create(['organizer_id' => $organizer->id, 'starts_at' => now()->subDays(10), 'ends_at' => now()->subDays(9)]);
        Event::factory()->create(['organizer_id' => $organizer->id, 'cancelled_at' => now()]);

        $this->getJson("/api/v1/organizers/{$organizer->id}")
            ->assertOk()
            ->assertJsonPath('data.name', 'Eric Ndayisaba')
            ->assertJsonPath('data.organisation', 'Lake Kivu YSA')
            ->assertJsonPath('data.sports', ['SOCCER'])
            ->assertJsonPath('meta.eventsHosted', 1)
            ->assertJsonPath('meta.upcomingCount', 1)
            ->assertJsonCount(1, 'upcoming')
            ->assertJsonPath('upcoming.0.id', (string) $upcoming->id)
            ->assertJsonMissingPath('data.email')
            ->assertJsonMissingPath('data.phone');
    });

    it('only shows event organiser accounts', function () {
        $guardian = User::factory()->guardian()->create();

        $this->getJson("/api/v1/organizers/{$guardian->id}")->assertNotFound();
    });

    it('links events to their organiser', function () {
        $organizer = User::factory()->withRole(Role::EventOrganizer)->create(['first_name' => 'Eric', 'last_name' => 'Ndayisaba']);
        $event = Event::factory()->create(['organizer_id' => $organizer->id]);

        $this->getJson("/api/v1/events/{$event->id}")
            ->assertOk()
            ->assertJsonPath('data.organizer.id', (string) $organizer->id)
            ->assertJsonPath('data.organizer.name', 'Eric Ndayisaba');
    });

    it('lets an organiser edit their profile', function () {
        $organizer = User::factory()->withRole(Role::EventOrganizer)->create();
        $payload = ['organisation' => 'Huye Sports Days', 'bio' => 'Tournaments.', 'sports' => ['NETBALL'], 'districts' => ['Huye']];

        $this->withToken(bearerFor($organizer))->putJson('/api/v1/me/organizer-profile', $payload)
            ->assertOk()
            ->assertJsonPath('data.organisation', 'Huye Sports Days')
            ->assertJsonPath('data.isMe', true);

        $this->withToken(bearerFor($organizer))->putJson('/api/v1/me/organizer-profile', [...$payload, 'districts' => ['Atlantis']])
            ->assertJsonValidationErrors('districts.0');

        expect($organizer->organizerProfile()->count())->toBe(1);
    });

    it('is only editable by organisers', function () {
        $this->withToken(bearerFor(User::factory()->coach()->create()))
            ->putJson('/api/v1/me/organizer-profile', ['sports' => [], 'districts' => []])
            ->assertForbidden();
    });
});
