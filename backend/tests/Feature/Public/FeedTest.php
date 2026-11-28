<?php

use App\Models\AthleteProfile;
use App\Models\Event;
use App\Models\OrganizationAnnouncement;
use App\Models\User;

it('requires sign-in', function () {
    $this->getJson('/api/v1/feed')->assertUnauthorized();
});

it('merges club announcements and published events, newest first', function () {
    $olderEvent = Event::factory()->create(['title' => 'Huye camp', 'published_at' => now()->subDays(3)]);
    $announcement = OrganizationAnnouncement::factory()->create(['body' => 'Tryouts next week', 'created_at' => now()->subDay()]);
    $newerEvent = Event::factory()->create(['title' => 'Kigali tryout', 'published_at' => now()->subHour()]);

    $this->withToken(bearerFor(User::factory()->guardian()->create()))
        ->getJson('/api/v1/feed')
        ->assertOk()
        ->assertJsonCount(3, 'data')
        ->assertJsonPath('data.0.id', "event-{$newerEvent->id}")
        ->assertJsonPath('data.0.kind', 'EVENT')
        ->assertJsonPath('data.0.event.title', 'Kigali tryout')
        ->assertJsonPath('data.1.id', "announcement-{$announcement->id}")
        ->assertJsonPath('data.1.body', 'Tryouts next week')
        ->assertJsonPath('data.1.organization.slug', $announcement->organization->slug)
        ->assertJsonPath('data.2.id', "event-{$olderEvent->id}");
});

it('leaves out unpublished, cancelled, invite-only and finished events', function () {
    Event::factory()->create(['published_at' => null]);
    Event::factory()->cancelled()->create();
    Event::factory()->past()->create();
    Event::factory()->create(['visibility' => 'INVITE_ONLY']);

    $this->withToken(bearerFor(User::factory()->scout()->create()))
        ->getJson('/api/v1/feed')
        ->assertOk()
        ->assertJsonCount(0, 'data');
});

it('never includes athletes', function () {
    AthleteProfile::factory()->create(['first_name' => 'Divine']);
    OrganizationAnnouncement::factory()->create();

    $response = $this->withToken(bearerFor(User::factory()->guardian()->create()))
        ->getJson('/api/v1/feed')
        ->assertOk();

    expect($response->content())->not->toContain('Divine');
});

it('paginates', function () {
    OrganizationAnnouncement::factory()->count(25)->create();

    $token = bearerFor(User::factory()->guardian()->create());

    $this->withToken($token)->getJson('/api/v1/feed')
        ->assertJsonCount(20, 'data')
        ->assertJsonPath('meta.last_page', 2);

    $this->withToken($token)->getJson('/api/v1/feed?page=2')
        ->assertJsonCount(5, 'data');
});

it('shows only followed clubs’ announcements to users who follow clubs', function () {
    $followed = OrganizationAnnouncement::factory()->create(['body' => 'From a followed club']);
    OrganizationAnnouncement::factory()->create(['body' => 'From another club']);
    $event = Event::factory()->create();
    $user = User::factory()->guardian()->create();
    $followed->organization->followers()->attach($user);

    $response = $this->withToken(bearerFor($user))
        ->getJson('/api/v1/feed')
        ->assertOk()
        ->assertJsonCount(2, 'data');

    expect(collect($response->json('data'))->pluck('id')->all())
        ->toContain("announcement-{$followed->id}", "event-{$event->id}");
});
