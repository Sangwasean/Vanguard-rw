<?php

use App\Enums\Role;
use App\Models\Organization;
use App\Models\OrganizerProfile;
use App\Models\ScoutApplication;
use App\Models\User;

it('finds coaches on a club’s staff, approved scouts, organisers and clubs by name', function () {
    $admin = User::factory()->withRole(Role::OrgAdmin)->create();
    $club = Organization::factory()->administeredBy($admin)->create(['name' => 'Remera Stars']);
    $coach = User::factory()->coach()->create(['first_name' => 'Remy', 'last_name' => 'Habimana']);
    $club->coaches()->attach($coach->id, ['appointed_by_id' => $admin->id, 'title' => 'U16 coach']);
    $scout = User::factory()->approvedScout()->create(['first_name' => 'Jean', 'last_name' => 'Remezo']);
    $organizer = User::factory()->withRole(Role::EventOrganizer)->create(['first_name' => 'Claire', 'last_name' => 'Rema']);
    OrganizerProfile::factory()->create(['user_id' => $organizer->id, 'organisation' => 'Kigali Cup']);

    $response = $this->withToken(bearerFor(User::factory()->guardian()->create()))
        ->getJson('/api/v1/search/people?q=rem')
        ->assertOk();

    expect(collect($response->json('data.people'))->pluck('kind', 'id')->all())->toBe([
        (string) $coach->id => 'coach',
        (string) $scout->id => 'scout',
        (string) $organizer->id => 'organizer',
    ])
        ->and($response->json('data.people.0.subtitle'))->toBe('U16 coach · Remera Stars')
        ->and($response->json('data.people.2.subtitle'))->toBe('Event organiser · Kigali Cup')
        ->and($response->json('data.clubs.0.id'))->toBe($club->slug);
});

it('leaves out coaches without a club, unapproved scouts, athletes’ families and emails', function () {
    User::factory()->coach()->create(['first_name' => 'Remy']);
    User::factory()->scout()->has(ScoutApplication::factory(), 'scoutApplication')->create(['first_name' => 'Remy']);
    User::factory()->guardian()->create(['first_name' => 'Remy']);
    User::factory()->withRole(Role::EventOrganizer)->create(['first_name' => 'Ange', 'email' => 'remy@example.com']);

    $this->withToken(bearerFor(User::factory()->guardian()->create()))
        ->getJson('/api/v1/search/people?q=remy')
        ->assertOk()
        ->assertJsonCount(0, 'data.people')
        ->assertJsonMissing(['email' => 'remy@example.com']);
});

it('treats % and _ in the search as plain text', function () {
    User::factory()->withRole(Role::EventOrganizer)->create(['first_name' => 'Ange']);

    $this->withToken(bearerFor(User::factory()->guardian()->create()))
        ->getJson('/api/v1/search/people?q=%25%25')
        ->assertOk()
        ->assertJsonCount(0, 'data.people');
});

it('needs a signed-in user and at least two characters', function () {
    $this->getJson('/api/v1/search/people?q=remy')->assertUnauthorized();

    $this->withToken(bearerFor(User::factory()->guardian()->create()))
        ->getJson('/api/v1/search/people?q=r')
        ->assertUnprocessable();
});
