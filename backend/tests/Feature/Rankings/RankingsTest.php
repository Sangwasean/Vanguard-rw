<?php

use App\Enums\Role;
use App\Models\AthleteProfile;
use App\Models\AthleteStatLine;
use App\Models\Organization;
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
        'source' => 'GAME',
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
        ->getJson('/api/v1/rankings?sport=SOCCER&age_group=U16&gender=FEMALE')
        ->assertOk()
        ->assertJsonPath('meta.ageGroup', 'U16')
        ->assertJsonPath('meta.gender', 'FEMALE')
        ->assertJsonPath('meta.total', 4)
        ->assertJsonPath('data.0.athlete.slug', $first->slug);

    expect(collect($response->json('data'))->pluck('rank')->all())->toBe([1, 2, 2, 4]);
});

it('never ranks athletes against other age groups or categories, and matches their badge', function () {
    $girl15 = AthleteProfile::factory()->aged(15)->create(['gender' => 'FEMALE']);
    $boy15 = AthleteProfile::factory()->aged(15)->create(['gender' => 'MALE']);
    $man19 = AthleteProfile::factory()->aged(19)->create(['gender' => 'MALE']);
    soccerLine($girl15, 9);
    soccerLine($boy15, 2);
    soccerLine($man19, 8);

    $response = $this->withToken($this->scoutToken)->getJson('/api/v1/rankings?sport=SOCCER')->assertOk();

    expect(collect($response->json('groups'))->map(fn (array $group) => $group['ageGroup'].' '.$group['gender'].' '.$group['total'])->all())
        ->toBe(['U16 FEMALE 1', 'U16 MALE 1', 'U21 MALE 1']);

    $this->withToken($this->scoutToken)
        ->getJson('/api/v1/rankings?sport=SOCCER&age_group=U21&gender=MALE')
        ->assertJsonPath('data.0.athlete.slug', $man19->slug)
        ->assertJsonPath('data.0.rank', 1);

    $this->withToken($this->scoutToken)
        ->getJson('/api/v1/athletes/'.$man19->slug.'/stats')
        ->assertOk()
        ->assertJsonPath('data.0.rank.rank', 1)
        ->assertJsonPath('data.0.rank.ageGroup', 'U21')
        ->assertJsonPath('data.0.rank.gender', 'MALE');
});

it('shows the first table when no age group or category is chosen', function () {
    soccerLine(AthleteProfile::factory()->aged(19)->create(['gender' => 'MALE']), 5);
    $youngest = AthleteProfile::factory()->aged(13)->create(['gender' => 'FEMALE']);
    soccerLine($youngest, 3);

    $this->withToken($this->scoutToken)
        ->getJson('/api/v1/rankings?sport=SOCCER')
        ->assertJsonPath('meta.ageGroup', 'U14')
        ->assertJsonPath('meta.gender', 'FEMALE')
        ->assertJsonPath('data.0.athlete.slug', $youngest->slug);
});

it('paginates the listed rows', function () {
    foreach (range(1, 12) as $goals) {
        soccerLine(AthleteProfile::factory()->aged(15)->create(['gender' => 'MALE']), $goals);
    }

    $this->withToken($this->scoutToken)
        ->getJson('/api/v1/rankings?sport=SOCCER&age_group=U16&gender=MALE&per_page=10&page=2')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.rank', 11)
        ->assertJsonPath('meta.page', 2)
        ->assertJsonPath('meta.lastPage', 2)
        ->assertJsonPath('meta.total', 12);
});

it('keeps true ranks when searching, filtering by club or showing verified athletes only', function () {
    $top = AthleteProfile::factory()->aged(15)->create(['gender' => 'FEMALE', 'first_name' => 'Aline']);
    $second = AthleteProfile::factory()->aged(15)->verified()->create(['gender' => 'FEMALE', 'first_name' => 'Grace']);
    soccerLine($top, 9);
    $club = Organization::factory()->create();
    soccerLine($second, 5)->forceFill(['organization_id' => $club->id])->save();

    $this->withToken($this->scoutToken)
        ->getJson('/api/v1/rankings?sport=SOCCER&age_group=U16&gender=FEMALE&q=grace')
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.rank', 2)
        ->assertJsonPath('meta.groupTotal', 2)
        ->assertJsonPath('meta.total', 1);

    $this->withToken($this->scoutToken)
        ->getJson('/api/v1/rankings?sport=SOCCER&age_group=U16&gender=FEMALE&verified=1')
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.athlete.slug', $second->slug)
        ->assertJsonPath('data.0.rank', 2);

    $this->withToken($this->scoutToken)
        ->getJson('/api/v1/rankings?sport=SOCCER&age_group=U16&gender=FEMALE&club='.$club->slug)
        ->assertJsonPath('data.0.athlete.slug', $second->slug);
});

it('only matches minors by first name when searching', function () {
    $minor = AthleteProfile::factory()->aged(14)->create(['gender' => 'FEMALE', 'first_name' => 'Divine', 'last_name' => 'Niyonsaba']);
    soccerLine($minor, 4);

    $this->withToken($this->scoutToken)
        ->getJson('/api/v1/rankings?sport=SOCCER&q=niyonsaba')
        ->assertJsonCount(0, 'data');
});

it('filters by district, ranking within it', function () {
    $gasabo = AthleteProfile::factory()->aged(15)->create(['gender' => 'FEMALE', 'district' => 'Gasabo']);
    soccerLine($gasabo, 3);
    soccerLine(AthleteProfile::factory()->aged(15)->create(['gender' => 'FEMALE', 'district' => 'Kicukiro']), 6);

    $this->withToken($this->scoutToken)
        ->getJson('/api/v1/rankings?sport=SOCCER&age_group=U16&gender=FEMALE&district=Gasabo')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.athlete.slug', $gasabo->slug)
        ->assertJsonPath('data.0.rank', 1)
        ->assertJsonPath('meta.scope', 'district');
});

it('leaves out unpublished athletes, players without appearances and other seasons', function () {
    soccerLine(AthleteProfile::factory()->unpublished()->create(), 9);
    soccerLine(AthleteProfile::factory()->create(), 9, matches: 0);
    soccerLine(AthleteProfile::factory()->create(), 9, season: '2020');

    $this->withToken($this->scoutToken)
        ->getJson('/api/v1/rankings?sport=SOCCER')
        ->assertOk()
        ->assertJsonCount(0, 'data')
        ->assertJsonCount(0, 'groups');
});

it('ranks swimmers fastest first', function () {
    $slow = AthleteProfile::factory()->create(['gender' => 'MALE']);
    $fast = AthleteProfile::factory()->create(['gender' => 'MALE']);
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

it('allows every signed-in account type except scouts awaiting approval', function () {
    foreach (Role::cases() as $role) {
        $response = $this->withToken(bearerFor(User::factory()->withRole($role)->create()))
            ->getJson('/api/v1/rankings?sport=SOCCER');
        $role === Role::Scout
            ? $response->assertForbidden()->assertJsonPath('code', 'SCOUT_NOT_APPROVED')
            : $response->assertOk();
        resetAuth();
    }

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
