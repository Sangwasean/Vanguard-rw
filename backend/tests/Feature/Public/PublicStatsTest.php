<?php

use App\Models\AthleteProfile;
use App\Models\Event;
use App\Models\Organization;
use Illuminate\Support\Facades\Cache;

beforeEach(fn () => Cache::flush());

it('counts published athletes, organisations, upcoming events and districts', function () {
    AthleteProfile::factory()->create(['district' => 'Gasabo']);
    AthleteProfile::factory()->verified()->create(['district' => 'Huye']);
    AthleteProfile::factory()->unpublished()->create(['district' => 'Rubavu']);
    Organization::factory()->create(['district' => 'Musanze']);
    Event::factory()->create(['district' => 'Gasabo']);
    Event::factory()->past()->create(['district' => 'Nyagatare']);
    Event::factory()->cancelled()->create(['district' => 'Karongi']);

    $this->getJson('/api/v1/stats')
        ->assertOk()
        ->assertExactJson(['data' => [
            'athletes' => 2,
            'verifiedAthletes' => 1,
            'organizations' => 1,
            'upcomingEvents' => 1,
            'districts' => 3,
        ]]);
});

it('returns only aggregates, never athlete details', function () {
    AthleteProfile::factory()->create(['first_name' => 'Divine']);

    $response = $this->getJson('/api/v1/stats')->assertOk();

    expect($response->content())->not->toContain('Divine')
        ->and(array_keys($response->json('data')))->each->toBeIn([
            'athletes', 'verifiedAthletes', 'organizations', 'upcomingEvents', 'districts',
        ]);
});

it('works on an empty platform without sign-in', function () {
    $this->getJson('/api/v1/stats')
        ->assertOk()
        ->assertJsonPath('data.athletes', 0)
        ->assertJsonPath('data.districts', 0);
});
