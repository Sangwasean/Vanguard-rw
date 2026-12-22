<?php

use App\Enums\Role;
use App\Models\AthleteProfile;
use App\Models\Event;
use App\Models\EventGameBoard;
use App\Models\Organization;
use App\Models\OrganizationRosterEntry;
use App\Models\PlayerHighlight;
use App\Models\User;
use App\Notifications\PlatformNotification;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;

/** @return array{0: User, 1: AthleteProfile} */
function highlightCoach(): array
{
    $admin = User::factory()->withRole(Role::OrgAdmin)->create();
    $club = Organization::factory()->administeredBy($admin)->create();
    $coach = User::factory()->coach()->create();
    $club->coaches()->attach($coach->id, ['appointed_by_id' => $admin->id]);
    $athlete = AthleteProfile::factory()->aged(15)->playing('SOCCER', 'ST')->create();
    OrganizationRosterEntry::factory()->confirmed()->create(['organization_id' => $club->id, 'athlete_profile_id' => $athlete->id]);

    return [$coach, $athlete];
}

it('links verified clips to the athlete’s recorded play and lists only approved clips for scouts', function () {
    $athlete = AthleteProfile::factory()->playing('SOCCER', 'ST')->create();
    $event = Event::factory()->create(['type' => 'MATCH', 'sport' => 'SOCCER', 'visibility' => 'PUBLIC', 'published_at' => now()]);
    $event->lineupEntries()->create(['organization_id' => Organization::factory()->create()->id, 'athlete_profile_id' => $athlete->id, 'jersey_number' => 9]);
    $action = (string) Str::uuid();
    EventGameBoard::openFor($event)->update([
        'status' => EventGameBoard::STATUS_FINAL,
        'finalized_at' => now(),
        'action_log' => [['id' => $action, 'athleteId' => $athlete->id, 'action' => 'GOAL']],
    ]);
    $payload = ['url' => 'https://youtu.be/dQw4w9WgXcQ?t=42', 'title' => 'Verified goal', 'sport' => 'SOCCER', 'category' => 'VERIFIED', 'position' => 'ST', 'event_id' => $event->id, 'start_seconds' => 0];
    $endpoint = "/api/v1/athletes/{$athlete->slug}/highlights";
    $this->withToken(bearerFor($athlete->owner))->postJson($endpoint, $payload)->assertUnprocessable()->assertJsonValidationErrors('action_id');
    $this->postJson($endpoint, [...$payload, 'action_id' => $action])->assertCreated()
        ->assertJsonPath('data.startSeconds', 0)->assertJsonPath('data.play.id', $action);
    PlayerHighlight::factory()->for($athlete, 'athleteProfile')->create(['category' => 'VERIFIED', 'status' => 'AWAITING_FAMILY']);
    resetAuth();
    $this->withToken(bearerFor(User::factory()->approvedScout()->create()))->getJson('/api/v1/scout/videos?category=VERIFIED&position=ST')
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.play.id', $action);
    resetAuth();
    $this->withToken(bearerFor($athlete->owner))->getJson('/api/v1/scout/videos')->assertForbidden();
});

it('reads only YouTube and Vimeo links', function (string $url, ?array $expected) {
    expect(PlayerHighlight::parseUrl($url))->toBe($expected);
})->with([
    'watch' => ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1m30s', ['provider' => 'YOUTUBE', 'video_id' => 'dQw4w9WgXcQ', 'start_seconds' => 90]],
    'short link' => ['https://youtu.be/dQw4w9WgXcQ?t=42', ['provider' => 'YOUTUBE', 'video_id' => 'dQw4w9WgXcQ', 'start_seconds' => 42]],
    'shorts' => ['https://youtube.com/shorts/dQw4w9WgXcQ', ['provider' => 'YOUTUBE', 'video_id' => 'dQw4w9WgXcQ', 'start_seconds' => null]],
    'vimeo' => ['https://vimeo.com/76979871', ['provider' => 'VIMEO', 'video_id' => '76979871', 'start_seconds' => null]],
    'plain http' => ['http://www.youtube.com/watch?v=dQw4w9WgXcQ', null],
    'look-alike host' => ['https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ', null],
    'bad id' => ['https://www.youtube.com/watch?v=<script>', null],
    'other site' => ['https://example.com/video.mp4', null],
    'javascript' => ['javascript:alert(1)', null],
]);

it('publishes the family’s own clips straight away', function () {
    $athlete = AthleteProfile::factory()->playing('SOCCER', 'ST')->create();

    $this->withToken(bearerFor($athlete->owner))
        ->postJson("/api/v1/athletes/{$athlete->slug}/highlights", ['url' => 'https://youtu.be/dQw4w9WgXcQ?t=42', 'title' => 'Free kick goal', 'sport' => 'SOCCER'])
        ->assertCreated()
        ->assertJsonPath('data.status', 'PUBLISHED')
        ->assertJsonPath('data.embedUrl', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?start=42');
});

it('holds a coach’s clip until the family approves, then shows it to scouts', function () {
    Notification::fake();
    [$coach, $athlete] = highlightCoach();
    $scout = User::factory()->approvedScout()->create();

    $id = $this->withToken(bearerFor($coach))
        ->postJson("/api/v1/athletes/{$athlete->slug}/highlights", ['url' => 'https://vimeo.com/76979871', 'title' => 'Hat-trick vs Rayon', 'sport' => 'SOCCER'])
        ->assertCreated()
        ->assertJsonPath('data.status', 'AWAITING_FAMILY')
        ->assertJsonPath('data.embedUrl', 'https://player.vimeo.com/video/76979871')
        ->json('data.id');
    Notification::assertSentTo($athlete->owner, PlatformNotification::class);

    resetAuth();
    $this->withToken(bearerFor($scout))->getJson("/api/v1/athletes/{$athlete->slug}/highlights")->assertOk()->assertJsonCount(0, 'data');
    resetAuth();
    $this->withToken(bearerFor($coach))->postJson("/api/v1/highlights/{$id}/approve")->assertForbidden();
    resetAuth();
    $this->withToken(bearerFor($athlete->owner))->getJson("/api/v1/athletes/{$athlete->slug}/highlights")->assertJsonCount(1, 'data')->assertJsonPath('meta.canDecide', true);
    $this->withToken(bearerFor($athlete->owner))->postJson("/api/v1/highlights/{$id}/approve")->assertOk()->assertJsonPath('data.status', 'PUBLISHED');
    resetAuth();
    $this->withToken(bearerFor($scout))->getJson("/api/v1/athletes/{$athlete->slug}/highlights")
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.title', 'Hat-trick vs Rayon')->assertJsonPath('meta.canAdd', false);
});

it('rejects links that are not YouTube or Vimeo, and sports the athlete does not play', function () {
    $athlete = AthleteProfile::factory()->playing('SOCCER', 'ST')->create();

    $this->withToken(bearerFor($athlete->owner))
        ->postJson("/api/v1/athletes/{$athlete->slug}/highlights", ['url' => 'https://example.com/clip.mp4', 'title' => 'Goal', 'sport' => 'BASKETBALL'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['sport']);
    $this->withToken(bearerFor($athlete->owner))
        ->postJson("/api/v1/athletes/{$athlete->slug}/highlights", ['url' => 'https://example.com/clip.mp4', 'title' => 'Goal', 'sport' => 'SOCCER'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['url' => 'YouTube or Vimeo']);
});

it('keeps adding to the family, coaches and registrars, and removing to the family and the person who added it', function () {
    [$coach, $athlete] = highlightCoach();
    $highlight = PlayerHighlight::factory()->for($athlete, 'athleteProfile')->create(['added_by_id' => $coach->id]);

    $this->withToken(bearerFor(User::factory()->approvedScout()->create()))
        ->postJson("/api/v1/athletes/{$athlete->slug}/highlights", ['url' => 'https://youtu.be/dQw4w9WgXcQ', 'title' => 'Goal', 'sport' => 'SOCCER'])
        ->assertForbidden();
    resetAuth();
    $this->withToken(bearerFor(User::factory()->guardian()->create()))->getJson("/api/v1/athletes/{$athlete->slug}/highlights")->assertForbidden();

    resetAuth();
    $this->withToken(bearerFor($athlete->owner))->deleteJson("/api/v1/highlights/{$highlight->id}")->assertNoContent();
    expect(PlayerHighlight::count())->toBe(0);
});
