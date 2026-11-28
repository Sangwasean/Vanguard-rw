<?php

use App\Enums\Role;
use App\Models\AthleteProfile;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\User;

beforeEach(function () {
    $this->event = Event::factory()->underway()->create();
    $this->organizerToken = bearerFor($this->event->organizer);
    $this->athlete = AthleteProfile::factory()->aged(14)->create(['last_name' => 'Uwimana']);
    $this->registration = EventRegistration::factory()->for($this->event)->for($this->athlete)->create();
});

it('gives the organiser a gate list without dates of birth, minors by last initial', function () {
    $response = $this->withToken($this->organizerToken)
        ->getJson("/api/v1/events/{$this->event->id}/attendees")
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.name', "{$this->athlete->first_name} U.")
        ->assertJsonPath('data.0.code', $this->registration->pass_code)
        ->assertJsonPath('data.0.token', $this->registration->pass_token);

    expect($response->json('data.0'))->not->toHaveKeys(['dateOfBirth', 'village', 'cell']);
});

it('hides the gate list from anyone but the organiser', function (?Role $role) {
    $user = $role ? User::factory()->withRole($role)->create() : User::factory()->create();

    $this->withToken(bearerFor($user))
        ->getJson("/api/v1/events/{$this->event->id}/attendees")
        ->assertForbidden();
})->with(['other organiser' => [Role::EventOrganizer], 'guardian' => [Role::Guardian], 'scout' => [Role::Scout], 'no role' => [null]]);

it('checks a pass in by QR token', function () {
    $this->withToken($this->organizerToken)
        ->postJson("/api/v1/events/{$this->event->id}/check-ins", ['token' => $this->registration->pass_token])
        ->assertOk()
        ->assertJsonPath('alreadyCheckedIn', false)
        ->assertJsonPath('data.checkInMethod', 'scan');

    expect($this->registration->fresh()->isCheckedIn())->toBeTrue();
});

it('checks a pass in by backup code, ignoring case, and reports a repeat scan', function () {
    $url = "/api/v1/events/{$this->event->id}/check-ins";

    $this->withToken($this->organizerToken)
        ->postJson($url, ['code' => strtolower($this->registration->pass_code)])
        ->assertOk()
        ->assertJsonPath('data.checkInMethod', 'manual');

    $firstTime = $this->registration->fresh()->checked_in_at;

    $this->withToken($this->organizerToken)
        ->postJson($url, ['code' => $this->registration->pass_code])
        ->assertOk()
        ->assertJsonPath('alreadyCheckedIn', true);

    expect($this->registration->fresh()->checked_in_at->equalTo($firstTime))->toBeTrue();
});

it('rejects a pass from another event', function () {
    $otherPass = EventRegistration::factory()->create();

    $this->withToken($this->organizerToken)
        ->postJson("/api/v1/events/{$this->event->id}/check-ins", ['token' => $otherPass->pass_token])
        ->assertNotFound()
        ->assertJsonPath('code', 'PASS_NOT_FOUND');

    expect($otherPass->fresh()->isCheckedIn())->toBeFalse();
});

it('stops another organiser checking people in', function () {
    $this->withToken(bearerFor(User::factory()->withRole(Role::EventOrganizer)->create()))
        ->postJson("/api/v1/events/{$this->event->id}/check-ins", ['token' => $this->registration->pass_token])
        ->assertForbidden();
});

it('syncs offline check-ins, keeping the recorded time and ignoring repeats', function () {
    $second = EventRegistration::factory()->for($this->event)->checkedIn()->create();
    $arrivedAt = now()->subMinutes(20)->startOfSecond();

    $this->withToken($this->organizerToken)
        ->postJson("/api/v1/events/{$this->event->id}/check-ins/sync", ['checkIns' => [
            ['registrationId' => $this->registration->id, 'at' => $arrivedAt->toIso8601String(), 'method' => 'scan'],
            ['registrationId' => $second->id, 'at' => now()->toIso8601String(), 'method' => 'manual'],
            ['registrationId' => EventRegistration::factory()->create()->id, 'at' => now()->toIso8601String(), 'method' => 'scan'],
        ]])
        ->assertOk()
        ->assertJsonPath('data.0.status', 'checked_in')
        ->assertJsonPath('data.1.status', 'already_checked_in')
        ->assertJsonPath('data.2.status', 'not_found');

    expect($this->registration->fresh()->checked_in_at->equalTo($arrivedAt))->toBeTrue();
});

it('rejects offline check-ins dated in the future', function () {
    $this->withToken($this->organizerToken)
        ->postJson("/api/v1/events/{$this->event->id}/check-ins/sync", ['checkIns' => [
            ['registrationId' => $this->registration->id, 'at' => now()->addHour()->toIso8601String(), 'method' => 'scan'],
        ]])
        ->assertStatus(422);
});

it('undoes a mistaken check-in', function () {
    $this->registration->forceFill(['checked_in_at' => now(), 'check_in_method' => 'scan'])->save();

    $this->withToken($this->organizerToken)
        ->deleteJson("/api/v1/events/{$this->event->id}/check-ins/{$this->registration->id}")
        ->assertOk()
        ->assertJsonPath('data.checkedInAt', null);
});
