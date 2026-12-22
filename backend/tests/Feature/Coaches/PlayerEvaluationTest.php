<?php

use App\Enums\Role;
use App\Models\AthleteProfile;
use App\Models\Event;
use App\Models\EventGameBoard;
use App\Models\Organization;
use App\Models\OrganizationRosterEntry;
use App\Models\PlayerEvaluation;
use App\Models\ScoutingReport;
use App\Models\User;
use App\Notifications\PlatformNotification;
use Illuminate\Support\Facades\Notification;

/**
 * A club with a coach and one published athlete confirmed on its roster.
 *
 * @return array{0: Organization, 1: User, 2: AthleteProfile}
 */
function evaluatingCoach(): array
{
    $admin = User::factory()->withRole(Role::OrgAdmin)->create();
    $club = Organization::factory()->administeredBy($admin)->create(['name' => 'Remera FA']);
    $coach = User::factory()->coach()->create(['first_name' => 'Didier', 'last_name' => 'Nshimiyimana']);
    $club->coaches()->attach($coach->id, ['appointed_by_id' => $admin->id, 'title' => 'U16 coach']);
    $athlete = AthleteProfile::factory()->aged(15)->playing('SOCCER', 'CM')->create();
    OrganizationRosterEntry::factory()->confirmed()->create(['organization_id' => $club->id, 'athlete_profile_id' => $athlete->id]);

    return [$club, $coach, $athlete];
}

/** @return array<string, mixed> */
function evaluationPayload(array $overrides = []): array
{
    return [
        'sport' => 'SOCCER',
        'position' => 'CM',
        'evaluated_on' => now()->subDay()->toDateString(),
        'period' => 'Term 1 2027',
        'ratings' => [
            'technique' => ['score' => 8, 'evidence' => 'Beat two players before the assist against APR.'],
            'passing' => ['score' => 7, 'evidence' => 'Switched play accurately all session.'],
            'teamwork' => ['score' => 9, 'evidence' => 'Captained the side in the cup match.'],
            'physical' => ['score' => 5, 'evidence' => 'Tired in the last 20 minutes of each match.'],
        ],
        'summary' => 'Ready for the U17 squad once fitness improves.',
        ...$overrides,
    ];
}

it('combines shared coach evidence with only the viewing scout’s private report', function () {
    [$club, $coach, $athlete] = evaluatingCoach();
    PlayerEvaluation::factory()->for($athlete, 'athleteProfile')->create([
        'organization_id' => $club->id, 'author_id' => $coach->id, 'sport' => 'SOCCER',
        'shared_with_scouts' => true, 'evaluated_on' => now()->subDays(4),
    ]);
    PlayerEvaluation::factory()->for($athlete, 'athleteProfile')->create([
        'organization_id' => $club->id, 'author_id' => $coach->id, 'sport' => 'SOCCER',
        'shared_with_scouts' => false, 'evaluated_on' => now()->subDay(),
    ]);
    $scout = User::factory()->approvedScout()->create();
    $other = User::factory()->approvedScout()->create();
    ScoutingReport::factory()->for($athlete, 'athleteProfile')->create(['user_id' => $scout->id, 'summary' => 'Private observation']);
    $endpoint = "/api/v1/athletes/{$athlete->slug}/evaluation-profile?sport=SOCCER";
    $this->withToken(bearerFor($scout))->getJson($endpoint)->assertOk()
        ->assertJsonPath('data.coach.date', now()->subDays(4)->toDateString())
        ->assertJsonPath('data.scout.summary', 'Private observation')
        ->assertJsonPath('data.benchmark', null);
    resetAuth();
    $this->withToken(bearerFor($other))->getJson($endpoint)->assertOk()->assertJsonPath('data.scout', null);
    resetAuth();
    $this->withToken(bearerFor($athlete->owner))->getJson($endpoint)->assertOk()
        ->assertJsonPath('data.coach.date', now()->subDay()->toDateString())->assertJsonPath('data.scout', null);
});

it('explains match ratings and benchmarks comparable peers with public finalized games', function () {
    [$club, , $athlete] = evaluatingCoach();
    $peers = AthleteProfile::factory()->count(5)->aged(15)->playing('SOCCER', 'CM')->create();
    $differentPosition = AthleteProfile::factory()->aged(15)->playing('SOCCER', 'ST')->create();
    $event = Event::factory()->for($club, 'organization')->create([
        'type' => 'MATCH', 'sport' => 'SOCCER', 'visibility' => 'PUBLIC', 'published_at' => now(),
        'starts_at' => now()->subWeek(), 'ends_at' => now()->subWeek()->addHours(2),
    ]);
    foreach ([$athlete, ...$peers, $differentPosition] as $index => $player) {
        $event->lineupEntries()->create(['organization_id' => $club->id, 'athlete_profile_id' => $player->id, 'jersey_number' => $index + 1]);
    }
    EventGameBoard::openFor($event)->update([
        'status' => EventGameBoard::STATUS_FINAL, 'finalized_at' => now(),
        'player_stats' => [$athlete->id => ['goals' => 1], $differentPosition->id => ['goals' => 2]],
    ]);
    $this->withToken(bearerFor($athlete->owner))
        ->getJson("/api/v1/athletes/{$athlete->slug}/evaluation-profile?sport=SOCCER")
        ->assertOk()
        ->assertJsonPath('data.matchAverage', 6.3)
        ->assertJsonPath('data.matches.0.ratingParts.goals', 1.3)
        ->assertJsonPath('data.benchmark.athletes', 5)
        ->assertJsonPath('data.benchmark.average', 5);
});

describe('writing evaluations', function () {
    it('lets a coach evaluate their athlete with evidence, and tells the family', function () {
        Notification::fake();
        [, $coach, $athlete] = evaluatingCoach();

        $this->withToken(bearerFor($coach))
            ->postJson("/api/v1/athletes/{$athlete->slug}/evaluations", evaluationPayload())
            ->assertCreated()
            ->assertJsonPath('data.overall', 7.3)
            ->assertJsonPath('data.ratings.0', ['key' => 'technique', 'score' => 8, 'evidence' => 'Beat two players before the assist against APR.'])
            ->assertJsonPath('data.organization.name', 'Remera FA')
            ->assertJsonPath('data.sharedWithScouts', false)
            ->assertJsonPath('data.mine', true);

        Notification::assertSentTo($athlete->owner, PlatformNotification::class, fn (PlatformNotification $notification): bool => str_contains($notification->title, 'New evaluation'));
    });

    it('requires evidence for every score and at least three scores', function (array $ratings, string $field) {
        [, $coach, $athlete] = evaluatingCoach();

        $this->withToken(bearerFor($coach))
            ->postJson("/api/v1/athletes/{$athlete->slug}/evaluations", evaluationPayload(['ratings' => $ratings]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors([$field]);
    })->with([
        'missing evidence' => [['technique' => ['score' => 8], 'passing' => ['score' => 7, 'evidence' => 'Good range.'], 'teamwork' => ['score' => 6, 'evidence' => 'Talks a lot.']], 'ratings.technique.evidence'],
        'too few' => [['technique' => ['score' => 8, 'evidence' => 'Good feet.']], 'ratings'],
        'out of range' => [['technique' => ['score' => 11, 'evidence' => 'Good feet.'], 'passing' => ['score' => 7, 'evidence' => 'Good range.'], 'teamwork' => ['score' => 6, 'evidence' => 'Talks a lot.']], 'ratings.technique.score'],
        'unknown attribute' => [['charisma' => ['score' => 8, 'evidence' => 'Very likeable.'], 'passing' => ['score' => 7, 'evidence' => 'Good range.'], 'teamwork' => ['score' => 6, 'evidence' => 'Talks a lot.']], 'ratings'],
    ]);

    it('only lets the athlete’s own coaches write', function () {
        [, , $athlete] = evaluatingCoach();
        $otherCoach = User::factory()->coach()->create();
        Organization::factory()->create()->coaches()->attach($otherCoach->id);

        foreach ([$otherCoach, User::factory()->approvedScout()->create(), $athlete->owner] as $user) {
            resetAuth();
            $this->withToken(bearerFor($user))->postJson("/api/v1/athletes/{$athlete->slug}/evaluations", evaluationPayload())->assertForbidden();
        }
    });

    it('lets the author correct and delete their evaluation, and no one else', function () {
        [$club, $coach, $athlete] = evaluatingCoach();
        $evaluation = PlayerEvaluation::factory()->for($athlete, 'athleteProfile')->create(['organization_id' => $club->id, 'author_id' => $coach->id]);
        $colleague = User::factory()->coach()->create();
        $club->coaches()->attach($colleague->id);

        $this->withToken(bearerFor($colleague))->patchJson("/api/v1/evaluations/{$evaluation->id}", ['summary' => 'Changed by someone else.'])->assertForbidden();
        $this->withToken(bearerFor($colleague))->deleteJson("/api/v1/evaluations/{$evaluation->id}")->assertForbidden();

        resetAuth();
        $this->withToken(bearerFor($coach))
            ->patchJson("/api/v1/evaluations/{$evaluation->id}", ['ratings' => evaluationPayload()['ratings'], 'shared_with_scouts' => true])
            ->assertOk()
            ->assertJsonPath('data.overall', 7.3)
            ->assertJsonPath('data.sharedWithScouts', true);

        $this->withToken(bearerFor($coach))->deleteJson("/api/v1/evaluations/{$evaluation->id}")->assertNoContent();
        expect(PlayerEvaluation::count())->toBe(0);
    });
});

describe('reading evaluations', function () {
    it('shows the family every evaluation, newest first', function () {
        [$club, $coach, $athlete] = evaluatingCoach();
        PlayerEvaluation::factory()->for($athlete, 'athleteProfile')->scores(['technique' => 5, 'passing' => 5, 'speed' => 5])->create(['organization_id' => $club->id, 'author_id' => $coach->id, 'evaluated_on' => now()->subMonths(3)]);
        PlayerEvaluation::factory()->for($athlete, 'athleteProfile')->scores(['technique' => 8, 'passing' => 7, 'speed' => 6])->create(['organization_id' => $club->id, 'author_id' => $coach->id, 'evaluated_on' => now()->subWeek()]);

        $this->withToken(bearerFor($athlete->owner))
            ->getJson("/api/v1/athletes/{$athlete->slug}/evaluations")
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.overall', 7)
            ->assertJsonPath('data.1.overall', 5)
            ->assertJsonPath('meta.canWrite', false);
    });

    it('shows scouts only shared evaluations of published athletes', function () {
        [$club, $coach, $athlete] = evaluatingCoach();
        PlayerEvaluation::factory()->for($athlete, 'athleteProfile')->create(['organization_id' => $club->id, 'author_id' => $coach->id, 'summary' => 'Private to the club and family.']);
        PlayerEvaluation::factory()->for($athlete, 'athleteProfile')->sharedWithScouts()->create(['organization_id' => $club->id, 'author_id' => $coach->id, 'summary' => 'Shared with scouts.']);
        $scout = User::factory()->approvedScout()->create();

        $this->withToken(bearerFor($scout))
            ->getJson("/api/v1/athletes/{$athlete->slug}/evaluations")
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.summary', 'Shared with scouts.');

        $athlete->forceFill(['published_at' => null])->save();
        $this->withToken(bearerFor($scout))->getJson("/api/v1/athletes/{$athlete->slug}/evaluations")->assertForbidden();
    });

    it('keeps evaluations from guardians of other athletes and unapproved scouts', function () {
        [, , $athlete] = evaluatingCoach();

        foreach ([User::factory()->guardian()->create(), User::factory()->scout()->create()] as $user) {
            resetAuth();
            $this->withToken(bearerFor($user))->getJson("/api/v1/athletes/{$athlete->slug}/evaluations")->assertForbidden();
        }
    });
});
