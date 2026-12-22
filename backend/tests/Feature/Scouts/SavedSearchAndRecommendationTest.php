<?php

use App\Models\AthleteProfile;
use App\Models\Event;
use App\Models\EventGameBoard;
use App\Models\Organization;
use App\Models\SavedSearch;
use App\Models\User;
use App\Notifications\PlatformNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;

/** @param array<int, array<string, int>> $stats */
function recommendationMatch(array $stats): void
{
    $home = Organization::factory()->create();
    $event = Event::factory()->for($home, 'organization')->create([
        'type' => 'MATCH', 'sport' => 'SOCCER', 'opponent_organization_id' => Organization::factory()->create()->id,
        'starts_at' => now()->subDays(3), 'ends_at' => now()->subDays(3)->addHours(2), 'started_at' => now()->subDays(3),
    ]);
    foreach (array_keys($stats) as $id) {
        $event->lineupEntries()->create(['organization_id' => $home->id, 'athlete_profile_id' => $id, 'jersey_number' => $id]);
    }
    EventGameBoard::openFor($event)->update([
        'status' => EventGameBoard::STATUS_FINAL, 'finalized_at' => now()->subDays(3), 'home_score' => 1, 'away_score' => 0,
        'player_stats' => collect($stats)->mapWithKeys(fn (array $line, int $id): array => [(string) $id => $line])->all(),
    ]);
}

describe('saved searches', function () {
    it('saves a search with its match count and lists only the scout’s own', function () {
        $scout = User::factory()->approvedScout()->create();
        AthleteProfile::factory()->count(2)->playing('SOCCER', 'CM')->create();
        AthleteProfile::factory()->playing('SOCCER', 'ST')->create();
        SavedSearch::factory()->create(['name' => 'Someone else’s']);

        $this->withToken(bearerFor($scout))
            ->postJson('/api/v1/me/saved-searches', ['name' => 'Central midfielders', 'filters' => ['sport' => 'SOCCER', 'positions' => ['CM'], 'district' => null]])
            ->assertCreated()
            ->assertJsonPath('data.matches', 2)
            ->assertJsonPath('data.filters', ['sport' => 'SOCCER', 'positions' => ['CM']])
            ->assertJsonPath('data.alerts', true);

        $this->withToken(bearerFor($scout))->getJson('/api/v1/me/saved-searches')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Central midfielders');
    });

    it('needs at least one valid filter', function (array $filters, string $field) {
        $this->withToken(bearerFor(User::factory()->approvedScout()->create()))
            ->postJson('/api/v1/me/saved-searches', ['name' => 'Everything', 'filters' => $filters])
            ->assertUnprocessable()
            ->assertJsonValidationErrors([$field]);
    })->with([
        'empty' => [['district' => ''], 'filters'],
        'bad sport' => [['sport' => 'CRICKET'], 'filters.sport'],
        'bad ages' => [['age_min' => 16, 'age_max' => 12], 'filters.age_max'],
    ]);

    it('lets only the owner change or delete a search', function () {
        $search = SavedSearch::factory()->create();
        $other = User::factory()->approvedScout()->create();

        $this->withToken(bearerFor($other))->patchJson("/api/v1/me/saved-searches/{$search->id}", ['alerts' => false])->assertNotFound();
        resetAuth();
        $this->withToken(bearerFor($search->user))->patchJson("/api/v1/me/saved-searches/{$search->id}", ['alerts' => false])->assertOk()->assertJsonPath('data.alerts', false);
        $this->withToken(bearerFor($search->user))->deleteJson("/api/v1/me/saved-searches/{$search->id}")->assertNoContent();
    });

    it('is not for guardians', function () {
        $this->withToken(bearerFor(User::factory()->guardian()->create()))->getJson('/api/v1/me/saved-searches')->assertForbidden();
    });

    it('alerts once about athletes published since the last check', function () {
        Notification::fake();
        $search = SavedSearch::factory()->create(['last_checked_at' => now()->subDay(), 'name' => 'CMs']);
        AthleteProfile::factory()->playing('SOCCER', 'CM')->create(['published_at' => now()->subDays(3)]);
        AthleteProfile::factory()->count(2)->playing('SOCCER', 'CM')->create(['published_at' => now()->subHour()]);
        AthleteProfile::factory()->playing('SOCCER', 'GK')->create(['published_at' => now()->subHour()]);
        SavedSearch::factory()->create(['alerts' => false, 'last_checked_at' => now()->subDay()]);

        $this->artisan('saved-searches:send-alerts')->assertSuccessful();
        Notification::assertSentTo($search->user, PlatformNotification::class, fn (PlatformNotification $notification): bool => $notification->title === '2 new athletes for "CMs"');
        Notification::assertSentTimes(PlatformNotification::class, 1);

        $this->artisan('saved-searches:send-alerts')->assertSuccessful();
        Notification::assertSentTimes(PlatformNotification::class, 1);
    });
});

describe('recommendations', function () {
    it('filters by save percentage using only reconciled goalkeeper totals', function () {
        $scout = User::factory()->approvedScout()->create();
        $keeper = AthleteProfile::factory()->playing('SOCCER', 'GK')->create();
        $incomplete = AthleteProfile::factory()->playing('SOCCER', 'GK')->create();
        recommendationMatch([$keeper->id => ['saves' => 4, 'keeper_goals_allowed' => 1]]);
        recommendationMatch([$incomplete->id => ['saves' => 8]]);
        Event::query()->update(['visibility' => 'PUBLIC', 'published_at' => now()]);
        EventGameBoard::query()->update(['away_score' => 1]);
        $this->withToken(bearerFor($scout))
            ->getJson('/api/v1/me/recommendations?sport=SOCCER&min_save_percentage=80')
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.athlete.id', (string) $keeper->id);
        $this->getJson('/api/v1/me/recommendations?sport=SOCCER&min_save_percentage=81')->assertOk()->assertJsonCount(0, 'data');
    });

    it('filters on sport, position, age and verified appearances', function () {
        $scout = User::factory()->approvedScout()->create();
        $keeper = AthleteProfile::factory()->aged(16)->playing('SOCCER', 'GK')->create();
        AthleteProfile::factory()->aged(16)->playing('SOCCER', 'GK')->create();
        recommendationMatch([$keeper->id => ['saves' => 3]]);
        Event::query()->update(['visibility' => 'PUBLIC', 'published_at' => now()]);

        $this->withToken(bearerFor($scout))
            ->getJson('/api/v1/me/recommendations?sport=SOCCER&positions[]=GK&age_min=15&age_max=17&min_appearances=1')
            ->assertOk()->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.athlete.id', (string) $keeper->id);
    });

    it('keeps named shortlist members private and editable by their owner', function () {
        $scout = User::factory()->approvedScout()->create();
        $other = User::factory()->approvedScout()->create();
        $athlete = AthleteProfile::factory()->playing('SOCCER', 'GK')->create();
        $url = '/api/v1/me/named-shortlists';
        $id = $this->withToken(bearerFor($scout))->postJson($url, ['name' => 'Keepers'])->assertCreated()->json('data.id');
        $this->putJson("$url/$id/athletes/{$athlete->id}")->assertOk();
        $this->getJson($url)->assertJsonPath('data.0.athletes.0.id', (string) $athlete->id);
        resetAuth();
        $this->withToken(bearerFor($other))->getJson($url)->assertJsonCount(0, 'data');
        $this->deleteJson("$url/$id/athletes/{$athlete->id}")->assertNotFound();
    });

    it('recommends similar, in-form and saved-search athletes with the reasons, never ones already followed', function () {
        $scout = User::factory()->approvedScout()->create();
        $followed = AthleteProfile::factory()->playing('SOCCER', 'CM')->create();
        DB::table('shortlist_entries')->insert(['user_id' => $scout->id, 'athlete_profile_id' => $followed->id]);
        SavedSearch::factory()->for($scout)->create(['name' => 'Kigali keepers', 'filters' => ['sport' => 'SOCCER', 'positions' => ['GK']]]);

        $similar = AthleteProfile::factory()->playing('SOCCER', 'CM')->verified()->create(['first_name' => 'Similar']);
        $keeper = AthleteProfile::factory()->playing('SOCCER', 'GK')->create(['first_name' => 'Keeper']);
        $unrelated = AthleteProfile::factory()->playing('SOCCER', 'LB')->create();
        $hidden = AthleteProfile::factory()->unpublished()->playing('SOCCER', 'CM')->create();
        recommendationMatch([$similar->id => ['goals' => 2], $followed->id => ['goals' => 3]]);

        $data = $this->withToken(bearerFor($scout))->getJson('/api/v1/me/recommendations')->assertOk()->json('data');
        $ids = collect($data)->pluck('athlete.id');

        expect($ids->all())->toBe([(string) $similar->id, (string) $keeper->id])
            ->and($data[0]['reasons'])->toBe(['Plays CM in Soccer, like 1 player you are following', 'Averaging 7.6 in the last 5 verified matches', 'ID verified'])
            ->and($data[0]['score'])->toEqual(1 + 2.6 + 1)
            ->and($data[1]['reasons'])->toBe(['Matches your saved search “Kigali keepers”'])
            ->and($ids)->not->toContain((string) $followed->id)
            ->and($ids)->not->toContain((string) $unrelated->id)
            ->and($ids)->not->toContain((string) $hidden->id);
    });

    it('is only for people who can view talent', function () {
        $this->withToken(bearerFor(User::factory()->scout()->create()))->getJson('/api/v1/me/recommendations')->assertForbidden();
    });
});
