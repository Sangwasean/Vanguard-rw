<?php

use App\Enums\Role;
use App\Models\AthleteProfile;
use App\Models\Conversation;
use App\Models\DevelopmentGoal;
use App\Models\DevelopmentPlan;
use App\Models\Event;
use App\Models\EventGameBoard;
use App\Models\EventInvitation;
use App\Models\Message;
use App\Models\Organization;
use App\Models\OrganizationRosterEntry;
use App\Models\PlayerEvaluation;
use App\Models\User;
use App\Notifications\PlatformNotification;
use Illuminate\Support\Facades\Notification;

/**
 * A club, its coach and one rostered soccer midfielder who played three finalized matches: one 40 days ago and two
 * since the plan window opened 30 days ago.
 *
 * @return array{0: Organization, 1: User, 2: AthleteProfile}
 */
function developingAthlete(): array
{
    $admin = User::factory()->withRole(Role::OrgAdmin)->create();
    $club = Organization::factory()->administeredBy($admin)->create(['name' => 'Remera FA']);
    $coach = User::factory()->coach()->create(['first_name' => 'Didier', 'last_name' => 'N']);
    $club->coaches()->attach($coach->id, ['appointed_by_id' => $admin->id]);
    $athlete = AthleteProfile::factory()->aged(15)->playing('SOCCER', 'CM')->create();
    OrganizationRosterEntry::factory()->confirmed()->create(['organization_id' => $club->id, 'athlete_profile_id' => $athlete->id]);

    foreach ([40 => ['passes' => 8, 'bad_passes' => 2], 20 => ['goals' => 1, 'passes' => 9, 'bad_passes' => 1], 5 => ['goals' => 1, 'passes' => 9, 'bad_passes' => 1]] as $daysAgo => $stats) {
        $event = Event::factory()->for($club, 'organization')->create([
            'type' => 'MATCH', 'sport' => 'SOCCER', 'opponent_organization_id' => Organization::factory()->create(['name' => "Rival {$daysAgo}"])->id,
            'starts_at' => now()->subDays($daysAgo), 'ends_at' => now()->subDays($daysAgo)->addHours(2), 'started_at' => now()->subDays($daysAgo),
        ]);
        $event->lineupEntries()->create(['organization_id' => $club->id, 'athlete_profile_id' => $athlete->id, 'jersey_number' => 8]);
        EventGameBoard::openFor($event)->update([
            'status' => EventGameBoard::STATUS_FINAL, 'finalized_at' => now()->subDays($daysAgo), 'home_score' => 1, 'away_score' => 0,
            'player_stats' => [(string) $athlete->id => $stats],
        ]);
    }

    return [$club, $coach, $athlete];
}

it('shows upcoming invitations and trials only to the athlete’s confirmed owner', function () {
    [, $coach, $athlete] = developingAthlete();
    $event = Event::factory()->create(['sport' => 'SOCCER', 'starts_at' => now()->addWeek(), 'published_at' => now()]);
    EventInvitation::create(['event_id' => $event->id, 'athlete_profile_id' => $athlete->id, 'status' => EventInvitation::PENDING]);
    $conversation = Conversation::factory()->create(['athlete_profile_id' => $athlete->id, 'guardian_id' => $athlete->owner_id]);
    Message::factory()->create([
        'conversation_id' => $conversation->id, 'sender_id' => $conversation->requester_id,
        'trial_event_title' => 'Upcoming trial', 'trial_starts_at' => now()->addWeek(), 'trial_venue' => 'Training pitch',
    ]);
    $url = "/api/v1/athletes/{$athlete->slug}/development";
    $this->withToken(bearerFor($athlete->owner))->getJson($url)->assertOk()
        ->assertJsonPath('data.opportunities.events.0.id', (string) $event->id)
        ->assertJsonPath('data.opportunities.trials.0.title', 'Upcoming trial');
    resetAuth();
    $this->withToken(bearerFor($coach))->getJson($url)->assertOk()->assertJsonPath('data.opportunities', null);
});

it('shows the rating trend, recent form and how evaluations moved', function () {
    [$club, $coach, $athlete] = developingAthlete();
    PlayerEvaluation::factory()->for($athlete, 'athleteProfile')->scores(['technique' => 5, 'passing' => 6, 'speed' => 7])->create(['organization_id' => $club->id, 'author_id' => $coach->id, 'evaluated_on' => now()->subMonths(4)]);
    PlayerEvaluation::factory()->for($athlete, 'athleteProfile')->scores(['technique' => 7, 'passing' => 8, 'speed' => 7])->create(['organization_id' => $club->id, 'author_id' => $coach->id, 'evaluated_on' => now()->subWeek()]);

    $this->withToken(bearerFor($athlete->owner))
        ->getJson("/api/v1/athletes/{$athlete->slug}/development")
        ->assertOk()
        ->assertJsonPath('data.sport', 'SOCCER')
        ->assertJsonPath('data.games', 3)
        ->assertJsonPath('data.ratingTrend.0.rating', 5)
        ->assertJsonPath('data.ratingTrend.0.opponent', 'Rival 40')
        ->assertJsonPath('data.ratingTrend.2.rating', 6.4)
        ->assertJsonPath('data.form.averageRating', 5.9)
        ->assertJsonPath('data.form.previousAverageRating', null)
        ->assertJsonPath('data.evaluations.trend.0.overall', 6)
        ->assertJsonPath('data.evaluations.trend.1.overall', 7.3)
        ->assertJsonPath('data.evaluations.attributes.0', ['key' => 'technique', 'first' => 5, 'latest' => 7])
        ->assertJsonPath('meta.canManage', false);
});

it('lets the coach set a plan with goals that track verified matches since it started', function () {
    Notification::fake();
    [, $coach, $athlete] = developingAthlete();

    $planId = $this->withToken(bearerFor($coach))
        ->postJson("/api/v1/athletes/{$athlete->slug}/development-plans", ['sport' => 'SOCCER', 'title' => 'Sharper in possession', 'starts_on' => now()->subDays(30)->toDateString()])
        ->assertCreated()
        ->assertJsonPath('data.gamesSinceStart', 2)
        ->json('data.id');
    Notification::assertSentTo($athlete->owner, PlatformNotification::class, fn (PlatformNotification $notification): bool => str_contains($notification->title, 'development plan'));

    $this->withToken(bearerFor($coach))
        ->postJson("/api/v1/development-plans/{$planId}/goals", ['title' => 'Pass accuracy over 85%', 'stat_key' => 'pass_pct', 'target_value' => 85])
        ->assertCreated()
        ->assertJsonPath('data.goals.0', fn (array $goal): bool => $goal['baselineValue'] == 80 && $goal['currentValue'] == 90 && $goal['targetMet'] && $goal['progress'] === 100);

    $this->withToken(bearerFor($coach))
        ->postJson("/api/v1/development-plans/{$planId}/goals", ['title' => 'Two goals a game', 'stat_key' => 'goals', 'target_value' => 2])
        ->assertCreated()
        ->assertJsonPath('data.goals.1', fn (array $goal): bool => $goal['baselineValue'] == 0 && $goal['currentValue'] == 1 && ! $goal['targetMet'] && $goal['progress'] === 50);

    $goalId = DevelopmentGoal::query()->where('stat_key', 'goals')->value('id');
    $this->withToken(bearerFor($coach))
        ->patchJson("/api/v1/development-goals/{$goalId}", ['status' => 'ACHIEVED', 'coach_comment' => 'Great month.'])
        ->assertOk()
        ->assertJsonPath('data.goals.1.status', 'ACHIEVED')
        ->assertJsonPath('data.goals.1.coachComment', 'Great month.');

    resetAuth();
    $this->withToken(bearerFor($athlete->owner))
        ->getJson("/api/v1/athletes/{$athlete->slug}/development")
        ->assertJsonPath('data.plans.0.title', 'Sharper in possession')
        ->assertJsonCount(2, 'data.plans.0.goals');
});

it('rejects goals on statistics the sport does not record', function () {
    [$club, $coach, $athlete] = developingAthlete();
    $plan = DevelopmentPlan::factory()->for($athlete, 'athleteProfile')->create(['organization_id' => $club->id, 'author_id' => $coach->id]);

    $this->withToken(bearerFor($coach))
        ->postJson("/api/v1/development-plans/{$plan->id}/goals", ['title' => 'More points', 'stat_key' => 'points', 'target_value' => 10])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['stat_key' => 'game board']);
});

it('keeps plans to the athlete’s own coaches and the dashboard from scouts and strangers', function () {
    [$club, $coach, $athlete] = developingAthlete();
    $plan = DevelopmentPlan::factory()->for($athlete, 'athleteProfile')->create(['organization_id' => $club->id, 'author_id' => $coach->id]);
    $otherCoach = User::factory()->coach()->create();
    Organization::factory()->create()->coaches()->attach($otherCoach->id);

    foreach ([$otherCoach, User::factory()->approvedScout()->create(), User::factory()->guardian()->create()] as $user) {
        resetAuth();
        $this->withToken(bearerFor($user))->getJson("/api/v1/athletes/{$athlete->slug}/development")->assertForbidden();
        $this->withToken(bearerFor($user))->postJson("/api/v1/development-plans/{$plan->id}/goals", ['title' => 'Something'])->assertForbidden();
    }

    resetAuth();
    $this->withToken(bearerFor($athlete->owner))->postJson("/api/v1/athletes/{$athlete->slug}/development-plans", ['sport' => 'SOCCER', 'title' => 'My own plan', 'starts_on' => today()->toDateString()])->assertForbidden();
});
