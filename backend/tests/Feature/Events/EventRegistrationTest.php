<?php

use App\Enums\Role;
use App\Models\AthleteProfile;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\User;

function registerAthlete(User $guardian, Event $event, AthleteProfile $athlete)
{
    return test()->withToken(bearerFor($guardian))
        ->postJson("/api/v1/events/{$event->id}/registrations", ['athleteSlug' => $athlete->slug]);
}

beforeEach(function () {
    $this->event = Event::factory()->create(['min_age' => 12, 'max_age' => 18]);
    $this->athlete = AthleteProfile::factory()->aged(15)->create();
    $this->guardian = $this->athlete->owner;
});

it('registers the guardian’s athlete and issues a pass', function () {
    $response = registerAthlete($this->guardian, $this->event, $this->athlete)
        ->assertCreated()
        ->assertJsonPath('data.eventId', (string) $this->event->id)
        ->assertJsonPath('data.athleteSlug', $this->athlete->slug)
        ->assertJsonPath('data.checkedInAt', null);

    $token = $response->json('data.token');
    $code = $response->json('data.code');

    expect($token)->toMatch('/^VANGUARD\.'.$this->event->id.'\.[a-f0-9]{48}$/')
        ->and($code)->toMatch('/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/');

    $registration = EventRegistration::firstOrFail();
    expect($registration->pass_token_hash)->toBe(hash('sha256', $token))
        ->and($registration->getRawOriginal('pass_token'))->not->toBe($token);
});

it('rejects a second registration for the same athlete', function () {
    registerAthlete($this->guardian, $this->event, $this->athlete)->assertCreated();

    registerAthlete($this->guardian, $this->event, $this->athlete)
        ->assertStatus(409)
        ->assertJsonPath('code', 'ALREADY_REGISTERED');
});

it('stops registration when the event is full', function () {
    $event = Event::factory()->capacity(1)->create();
    EventRegistration::factory()->for($event)->create();

    registerAthlete($this->guardian, $event, $this->athlete)
        ->assertStatus(409)
        ->assertJsonPath('code', 'EVENT_FULL');
});

it('judges the age bracket on the day the event starts', function () {
    $event = Event::factory()->create(['min_age' => 16, 'max_age' => 18]);

    registerAthlete($this->guardian, $event, $this->athlete)
        ->assertStatus(422)
        ->assertJsonPath('code', 'AGE_NOT_ELIGIBLE');
});

it('enforces the competition category', function () {
    $event = Event::factory()->create(['gender' => $this->athlete->gender === 'MALE' ? 'FEMALE' : 'MALE']);

    registerAthlete($this->guardian, $event, $this->athlete)
        ->assertStatus(422)
        ->assertJsonPath('code', 'CATEGORY_NOT_ELIGIBLE');
});

it('refuses past, cancelled and closed events', function (string $state) {
    $event = match ($state) {
        'past' => Event::factory()->past()->create(),
        'cancelled' => Event::factory()->cancelled()->create(),
        'deadline passed' => Event::factory()->create(['registration_deadline' => now()->subDay()]),
    };

    registerAthlete($this->guardian, $event, $this->athlete)
        ->assertStatus(409)
        ->assertJsonPath('code', 'EVENT_CLOSED');
})->with(['past', 'cancelled', 'deadline passed']);

it('only lets guardians register their own published athletes', function () {
    $someoneElsesAthlete = AthleteProfile::factory()->aged(15)->create();
    $unpublished = AthleteProfile::factory()->aged(15)->unpublished()->for($this->guardian, 'owner')->create();

    registerAthlete($this->guardian, $this->event, $someoneElsesAthlete)->assertNotFound();
    resetAuth();
    registerAthlete($this->guardian, $this->event, $unpublished)->assertNotFound();

    expect(EventRegistration::count())->toBe(0);
});

it('refuses accounts that are not guardians', function () {
    $scout = User::factory()->withRole(Role::Scout)->create();

    registerAthlete($scout, $this->event, $this->athlete)->assertForbidden();
});

it('lists the guardian’s passes, soonest first, with the full athlete name', function () {
    $later = Event::factory()->create(['starts_at' => now()->addDays(30), 'ends_at' => now()->addDays(30)->addHours(2)]);
    EventRegistration::factory()->for($later)->for($this->athlete)->create();
    EventRegistration::factory()->for($this->event)->for($this->athlete)->create();
    EventRegistration::factory()->create();

    $this->withToken(bearerFor($this->guardian))
        ->getJson('/api/v1/me/passes')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.eventId', (string) $this->event->id)
        ->assertJsonPath('data.0.athleteName', "{$this->athlete->first_name} {$this->athlete->last_name}");
});

it('lets the guardian cancel a pass before the event', function () {
    $registration = EventRegistration::factory()->for($this->event)->for($this->athlete)->create();

    $this->withToken(bearerFor($this->guardian))
        ->deleteJson("/api/v1/me/passes/{$registration->id}")
        ->assertNoContent();

    expect(EventRegistration::count())->toBe(0);
});

it('does not cancel someone else’s pass or one already used', function () {
    $otherPass = EventRegistration::factory()->create();
    $usedPass = EventRegistration::factory()->for($this->event)->for($this->athlete)->checkedIn()->create();
    $token = bearerFor($this->guardian);

    $this->withToken($token)->deleteJson("/api/v1/me/passes/{$otherPass->id}")->assertNotFound();
    $this->withToken($token)
        ->deleteJson("/api/v1/me/passes/{$usedPass->id}")
        ->assertStatus(409)
        ->assertJsonPath('code', 'REGISTRATION_LOCKED');

    expect(EventRegistration::count())->toBe(2);
});
