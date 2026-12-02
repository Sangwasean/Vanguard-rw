<?php

use App\Enums\Role;
use App\Models\AthleteMilestone;
use App\Models\AthleteProfile;
use App\Models\Event;
use App\Models\Organization;
use App\Models\OrganizationAnnouncement;
use App\Models\User;
use App\Notifications\PlatformNotification;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;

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

it('leaves out milestones that were not published to the feed', function () {
    $athlete = AthleteProfile::factory()->create(['first_name' => 'Divine']);
    AthleteMilestone::factory()->for($athlete)->create();
    OrganizationAnnouncement::factory()->create();

    $response = $this->withToken(bearerFor(User::factory()->guardian()->create()))
        ->getJson('/api/v1/feed')
        ->assertOk();

    expect($response->content())->not->toContain('Divine');
});

it('publishes a guardian milestone to all feeds and notifies each tagged account once', function () {
    Notification::fake();
    $athlete = AthleteProfile::factory()->aged(15)->create(['first_name' => 'Divine', 'last_name' => 'Uwimana']);
    $coach = User::factory()->withRole(Role::Coach)->create(['first_name' => 'Alex']);
    $admin = User::factory()->withRole(Role::OrgAdmin)->create(['first_name' => 'Marie']);
    $club = Organization::factory()->administeredBy($admin)->create(['name' => 'Kigali Juniors']);
    $viewer = User::factory()->guardian()->create();
    Organization::factory()->create()->followers()->attach($viewer);

    $response = $this->withToken(bearerFor($athlete->owner))->postJson("/api/v1/athletes/{$athlete->slug}/milestones", [
        'title' => 'Won the district final',
        'sport' => 'SOCCER',
        'achievedOn' => now()->subDay()->toDateString(),
        'body' => 'Our first district final.',
        'links' => ['https://example.com/results'],
        'coverUrl' => 'https://example.com/cover.jpg',
        'videoUrl' => 'https://example.com/highlights.mp4',
        'mentions' => [
            ['kind' => 'person', 'id' => $coach->id],
            ['kind' => 'person', 'id' => $admin->id],
            ['kind' => 'organization', 'id' => $club->id],
        ],
    ])->assertCreated()->assertJsonPath('data.milestone.athleteName', 'Divine U.')
        ->assertJsonPath('data.milestone.attachments.videoUrl', 'https://example.com/highlights.mp4')
        ->assertJsonCount(3, 'data.milestone.mentions');

    $id = $response->json('data.milestone.id');
    Notification::assertSentToTimes($coach, PlatformNotification::class, 1);
    Notification::assertSentToTimes($admin, PlatformNotification::class, 1);
    Notification::assertSentTo($coach, PlatformNotification::class, fn ($notification) => $notification->href === "/feed/milestones/{$id}");
    resetAuth();

    $this->withToken(bearerFor($viewer))->getJson('/api/v1/feed')
        ->assertOk()->assertJsonPath('data.0.id', "milestone-{$id}");
    $this->getJson("/api/v1/feed/milestones/{$id}")
        ->assertOk()->assertJsonPath('data.milestone.title', 'Won the district final')
        ->assertJsonMissingPath('data.milestone.athlete');
    $this->getJson('/api/v1/milestone-mentions?q=Alex')
        ->assertOk()->assertJsonPath('data.0.id', (string) $coach->id)
        ->assertJsonMissingPath('data.0.email');
    $this->postJson("/api/v1/athletes/{$athlete->slug}/milestones", [])->assertForbidden();
});

it('lets a self-managed adult athlete publish and rejects unsafe media URLs', function () {
    $adult = User::factory()->withRole(Role::Athlete)->create();
    $athlete = AthleteProfile::factory()->aged(21)->for($adult, 'owner')->create();
    $payload = ['title' => 'New personal best', 'sport' => 'SWIMMING', 'achievedOn' => now()->subDay()->toDateString()];
    $url = "/api/v1/athletes/{$athlete->slug}/milestones";

    $this->withToken(bearerFor($adult))->postJson($url, [...$payload, 'coverUrl' => 'javascript:alert(1)'])
        ->assertUnprocessable()->assertJsonValidationErrors('coverUrl');
    $this->postJson($url, $payload)->assertCreated();
    expect($athlete->milestones()->count())->toBe(1);
});

it('serves uploaded milestone media through a signed link and persists reactions and comments', function () {
    Storage::fake('local');
    $athlete = AthleteProfile::factory()->create();
    $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZ1sAAAAASUVORK5CYII=');
    $post = $this->withToken(bearerFor($athlete->owner))->post("/api/v1/athletes/{$athlete->slug}/milestones", [
        'title' => 'Training milestone',
        'sport' => 'SOCCER',
        'achievedOn' => now()->subDay()->toDateString(),
        'coverFile' => UploadedFile::fake()->createWithContent('cover.png', $png),
    ], ['Accept' => 'application/json'])->assertCreated()
        ->assertJsonPath('data.kind', 'MILESTONE')->json('data.milestone');
    $url = "/api/v1/feed/milestones/{$post['id']}";

    $this->get($url.'/media/cover')->assertForbidden();
    $this->get($post['attachments']['coverUrl'])->assertOk()->assertHeader('Content-Type', 'image/png');
    resetAuth();

    $viewer = User::factory()->guardian()->create(['first_name' => 'Pat']);
    $this->withToken(bearerFor($viewer));
    $this->putJson($url.'/like', ['liked' => true])->assertOk()->assertJsonPath('data.likes', 1);
    $this->putJson($url.'/like', ['liked' => true])->assertOk()->assertJsonPath('data.likes', 1);
    $this->postJson($url.'/comments', ['body' => 'Congratulations!'])->assertCreated()->assertJsonPath('data.author', 'Pat');
    $this->getJson($url.'/comments')->assertOk()->assertJsonPath('data.0.body', 'Congratulations!');
    $this->getJson('/api/v1/feed')->assertOk()->assertJsonPath('data.0.kind', 'MILESTONE')->assertJsonPath('data.0.milestone.liked', true)
        ->assertJsonPath('data.0.milestone.comments', 1);
    $this->putJson($url.'/like', ['liked' => false])->assertOk()->assertJsonPath('data.likes', 0);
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
