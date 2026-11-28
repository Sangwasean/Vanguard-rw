<?php

use App\Models\AthleteProfile;
use App\Models\AthleteStatLine;
use App\Models\User;
use App\Services\Rankings\RankingService;

beforeEach(function () {
    $this->scoutToken = bearerFor(User::factory()->approvedScout()->create());
});

function soccerLine(AthleteProfile $athlete, int $goals, int $matches = 10, ?string $season = null): AthleteStatLine
{
    return AthleteStatLine::factory()->create([
        'athlete_profile_id' => $athlete->id,
        'season' => $season ?? RankingService::currentSeason(),
        'metrics' => ['matches' => $matches, 'goals' => $goals, 'assists' => 0],
    ]);
}

it('ranks athletes by rating, with ties sharing a rank', function () {
    $first = AthleteProfile::factory()->aged(15)->create(['gender' => 'FEMALE']);
    $tiedA = AthleteProfile::factory()->aged(15)->create(['gender' => 'FEMALE']);
    $tiedB = AthleteProfile::factory()->aged(14)->create(['gender' => 'FEMALE']);
    $last = AthleteProfile::factory()->aged(14)->create(['gender' => 'FEMALE']);
    soccerLine($first, 9);
    soccerLine($tiedA, 5);
    soccerLine($tiedB, 5);
    soccerLine($last, 1);

    $response = $this->withToken($this->scoutToken)
        ->getJson('/api/v1/rankings?sport=SOCCER&age_group=U16')
        ->assertOk()
        ->assertJsonPath('meta.total', 4)
        ->assertJsonPath('data.0.athlete.slug', $first->slug)
        ->assertJsonPath('data.0.rank', 1)
        ->assertJsonPath('data.3.rank', 4);

    expect(collect($response->json('data'))->pluck('rank')->all())->toBe([1, 2, 2, 4]);
});

it('filters by age group, gender and district', function () {
    $u16Girl = AthleteProfile::factory()->aged(15)->create(['gender' => 'FEMALE', 'district' => 'Gasabo']);
    soccerLine($u16Girl, 3);
    soccerLine(AthleteProfile::factory()->aged(15)->create(['gender' => 'MALE', 'district' => 'Gasabo']), 4);
    soccerLine(AthleteProfile::factory()->aged(19)->create(['gender' => 'FEMALE', 'district' => 'Gasabo']), 5);
    soccerLine(AthleteProfile::factory()->aged(15)->create(['gender' => 'FEMALE', 'district' => 'Kicukiro']), 6);

    $this->withToken($this->scoutToken)
        ->getJson('/api/v1/rankings?sport=SOCCER&age_group=U16&gender=FEMALE&district=Gasabo')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.athlete.slug', $u16Girl->slug);
});

it('leaves out unpublished athletes, small samples and other seasons', function () {
    soccerLine(AthleteProfile::factory()->unpublished()->create(), 9);
    soccerLine(AthleteProfile::factory()->create(), 9, matches: 2);
    soccerLine(AthleteProfile::factory()->create(), 9, season: '2020');

    $this->withToken($this->scoutToken)
        ->getJson('/api/v1/rankings?sport=SOCCER')
        ->assertOk()
        ->assertJsonCount(0, 'data');
});

it('ranks swimmers fastest first', function () {
    $slow = AthleteProfile::factory()->create();
    $fast = AthleteProfile::factory()->create();
    AthleteStatLine::factory()->metrics('SWIMMING', ['races' => 2, 'best_50m_seconds' => 34.5])->create(['athlete_profile_id' => $slow->id]);
    AthleteStatLine::factory()->metrics('SWIMMING', ['races' => 2, 'best_50m_seconds' => 29.9])->create(['athlete_profile_id' => $fast->id]);

    $this->withToken($this->scoutToken)
        ->getJson('/api/v1/rankings?sport=SWIMMING')
        ->assertJsonPath('data.0.athlete.slug', $fast->slug)
        ->assertJsonPath('meta.higherIsBetter', false);
});

it('applies the child-safety rules to ranked athletes', function () {
    $minor = AthleteProfile::factory()->aged(13)->create(['last_name' => 'Ingabire', 'village' => 'Ruhango']);
    soccerLine($minor, 4);

    $response = $this->withToken($this->scoutToken)
        ->getJson('/api/v1/rankings?sport=SOCCER')
        ->assertJsonPath('data.0.athlete.lastName', 'I.');

    expect($response->json('data.0.athlete'))->not->toHaveKeys(['dateOfBirth', 'village', 'cell']);
});

it('is only for approved scouts, clubs and admins', function () {
    $this->withToken(bearerFor(User::factory()->scout()->create()))
        ->getJson('/api/v1/rankings?sport=SOCCER')
        ->assertForbidden()
        ->assertJsonPath('code', 'SCOUT_NOT_APPROVED');
    resetAuth();
    $this->withToken(bearerFor(User::factory()->guardian()->create()))
        ->getJson('/api/v1/rankings?sport=SOCCER')
        ->assertForbidden();
    resetAuth();
    $this->withoutToken()->getJson('/api/v1/rankings?sport=SOCCER')->assertUnauthorized();
});

it('requires a valid sport and age group', function () {
    $this->withToken($this->scoutToken)
        ->getJson('/api/v1/rankings?sport=CRICKET&age_group=U99')
        ->assertStatus(422)
        ->assertJsonValidationErrors(['sport', 'age_group']);
});

it('shows each athlete’s best national rank in discovery and can sort by rating', function () {
    $top = AthleteProfile::factory()->aged(15)->playing('SOCCER', 'ST')->create(['gender' => 'MALE']);
    $second = AthleteProfile::factory()->aged(15)->playing('SOCCER', 'ST')->create(['gender' => 'MALE']);
    AthleteProfile::factory()->aged(15)->playing('SOCCER', 'GK')->create(['gender' => 'MALE']);
    soccerLine($top, 8);
    soccerLine($second, 3);

    $this->withToken($this->scoutToken)
        ->getJson('/api/v1/discover/athletes?sport=SOCCER&sort=rating')
        ->assertOk()
        ->assertJsonPath('data.0.slug', $top->slug)
        ->assertJsonPath('data.0.bestRank.rank', 1)
        ->assertJsonPath('data.0.bestRank.ageGroup', 'U16')
        ->assertJsonPath('data.1.slug', $second->slug)
        ->assertJsonPath('data.1.bestRank.rank', 2)
        ->assertJsonPath('data.2.bestRank', null);
});
