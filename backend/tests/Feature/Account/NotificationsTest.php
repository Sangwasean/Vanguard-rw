<?php

use App\Enums\Role;
use App\Enums\RosterStatus;
use App\Enums\VerificationStatus;
use App\Models\AthleteProfile;
use App\Models\AthleteVerification;
use App\Models\ContactRequest;
use App\Models\Event;
use App\Models\Organization;
use App\Models\OrganizationRosterEntry;
use App\Models\User;
use App\Notifications\PlatformNotification;
use App\Services\Events\EventRegistrationService;
use App\Services\Messaging\MessagingService;
use Illuminate\Support\Facades\Notification;

/** The kinds of notifications a user has, newest first. */
function notificationKinds(User $user): array
{
    return $user->fresh()->notifications()->get()->pluck('data.kind')->all();
}

function latestNotification(User $user): array
{
    return $user->fresh()->notifications()->first()->data;
}

beforeEach(function () {
    $this->messaging = app(MessagingService::class);
    $this->requester = User::factory()->withRole(Role::OrgAdmin)->create(['first_name' => 'Patrick', 'last_name' => 'Habyarimana']);
    $this->athlete = AthleteProfile::factory()->aged(14)->create(['first_name' => 'Aline', 'last_name' => 'Uwase']);
    $this->guardian = $this->athlete->owner;
    $this->guardian->update(['first_name' => 'Marie', 'last_name' => 'Mukamana']);
});

describe('contact requests and messages', function () {
    it('tells the guardian about a new request, using the athlete’s first name', function () {
        $this->messaging->requestContact($this->requester, $this->athlete, ['message' => 'We would like to invite Aline to train.']);

        expect(notificationKinds($this->guardian))->toBe(['CONTACT_REQUEST'])
            ->and(latestNotification($this->guardian)['title'])->toBe('New request to contact Aline')
            ->and(latestNotification($this->guardian)['body'])->toContain('Patrick Habyarimana')
            ->and(notificationKinds($this->requester))->toBe([]);
    });

    it('tells the requester about the decision without the minor’s last name or the guardian’s surname', function () {
        $request = $this->messaging->requestContact($this->requester, $this->athlete, ['message' => 'We would like to invite Aline to train.']);
        $this->messaging->approve($request);

        $notification = latestNotification($this->requester);

        expect($notification['kind'])->toBe('REQUEST_APPROVED')
            ->and($notification['body'])->toContain('Aline U.')
            ->and($notification['body'])->toContain('Marie')
            ->and($notification['body'])->not->toContain('Uwase')
            ->and($notification['body'])->not->toContain('Mukamana');
    });

    it('tells the requester when a request is declined', function () {
        $request = $this->messaging->requestContact($this->requester, $this->athlete, ['message' => 'We would like to invite Aline to train.']);
        $this->messaging->deny($request);

        expect(notificationKinds($this->requester))->toBe(['REQUEST_DENIED']);
    });

    it('does not alert the guardian about the request messages copied into a new conversation', function () {
        $request = ContactRequest::factory()->withTrialInvite()->create([
            'athlete_profile_id' => $this->athlete->id,
            'requester_id' => $this->requester->id,
        ]);
        $this->guardian->notifications()->delete();

        $this->messaging->approve($request);

        expect(notificationKinds($this->guardian))->toBe([]);
    });

    it('collapses new messages into one unread notification per conversation', function () {
        $request = $this->messaging->requestContact($this->requester, $this->athlete, ['message' => 'We would like to invite Aline to train.']);
        $conversation = $this->messaging->approve($request)->conversation;
        $this->guardian->notifications()->delete();

        $this->travel(1)->minutes();
        $this->messaging->sendMessage($conversation, $this->requester, ['body' => 'Hello']);
        $this->messaging->sendMessage($conversation, $this->requester, ['body' => 'Are you free on Saturday?']);

        expect(notificationKinds($this->guardian))->toBe(['NEW_MESSAGE']);

        $this->guardian->unreadNotifications->markAsRead();
        $this->travel(1)->minutes();
        $this->messaging->sendMessage($conversation->fresh(), $this->requester, ['body' => 'One more thing']);

        expect($this->guardian->fresh()->unreadNotifications()->count())->toBe(1);
    });

    it('sends trial invites and their answers as their own notifications', function () {
        $request = $this->messaging->requestContact($this->requester, $this->athlete, ['message' => 'We would like to invite Aline to train.']);
        $conversation = $this->messaging->approve($request)->conversation;

        $this->travel(1)->minutes();
        $invite = $this->messaging->sendMessage($conversation, $this->requester, [
            'trial_event_title' => 'Kigali U-17 tryout',
            'trial_starts_at' => now()->addWeek(),
            'trial_venue' => 'Remera pitch',
        ]);
        $this->messaging->respondToTrial($invite->fresh(), true);

        expect(latestNotification($this->guardian)['kind'])->toBe('TRIAL_INVITE')
            ->and(latestNotification($this->requester)['kind'])->toBe('TRIAL_RESPONSE')
            ->and(latestNotification($this->requester)['title'])->toBe('Trial invite accepted');
    });
});

describe('events, rosters, scouts and ID checks', function () {
    it('confirms a registration to the guardian and tells the organiser', function () {
        $event = Event::factory()->create(['min_age' => 10, 'max_age' => 18]);

        app(EventRegistrationService::class)->register($this->guardian, $event, $this->athlete);

        expect(notificationKinds($this->guardian))->toBe(['REGISTRATION_CONFIRMED'])
            ->and(notificationKinds($event->organizer))->toBe(['REGISTRATION_NEW']);
    });

    it('tells the organiser once the event is full', function () {
        $event = Event::factory()->create(['min_age' => 10, 'max_age' => 18, 'capacity' => 1]);

        app(EventRegistrationService::class)->register($this->guardian, $event, $this->athlete);

        expect(notificationKinds($event->organizer))->toBe(['EVENT_FULL']);
    });

    it('sends roster invites to the guardian and the answer to the club admins', function () {
        $admin = User::factory()->withRole(Role::OrgAdmin)->create();
        $organization = Organization::factory()->administeredBy($admin)->create();

        $entry = OrganizationRosterEntry::factory()->create([
            'organization_id' => $organization->id,
            'athlete_profile_id' => $this->athlete->id,
        ]);
        $entry->respond(RosterStatus::Confirmed);

        expect(notificationKinds($this->guardian))->toBe(['ROSTER_INVITE'])
            ->and(notificationKinds($admin))->toBe(['ROSTER_CONFIRM'])
            ->and(latestNotification($admin)['body'])->toContain('Aline U.');
    });

    it('tells admins about scout applications and the scout about the decision', function () {
        $admin = User::factory()->withRole(Role::SuperAdmin)->create();
        $scout = User::factory()->scout()->create(['first_name' => 'Diane', 'last_name' => 'Uwimana']);

        $application = $this->withToken(bearerFor($scout))->putJson('/api/v1/scout-application', [
            'organisation' => 'Rwanda Netball Federation',
            'scout_role' => 'SCOUT',
            'phone' => '+250788123456',
            'reference' => 'FED-2026-114',
            'reason' => 'I scout youth netball players for the national development squad.',
        ])->assertSuccessful()->json('data');

        resetAuth();

        $this->withToken(bearerFor($admin))
            ->postJson("/api/v1/admin/scout-applications/{$application['id']}/approve")
            ->assertOk();

        expect(notificationKinds($admin))->toBe(['SCOUT_APPROVAL'])
            ->and(notificationKinds($scout))->toBe(['SCOUT_APPROVED']);
    });

    it('tells admins about new ID checks and the owner about the decision', function () {
        $admin = User::factory()->withRole(Role::SuperAdmin)->create();

        $verification = AthleteVerification::factory()->create(['athlete_profile_id' => $this->athlete->id]);
        $verification->forceFill(['status' => VerificationStatus::Approved, 'reviewed_at' => now()])->save();

        expect(notificationKinds($admin))->toBe(['ID_QUEUE'])
            ->and(latestNotification($admin)['body'])->toContain('Aline U.')
            ->and(latestNotification($admin)['body'])->not->toContain('Uwase')
            ->and(notificationKinds($this->guardian))->toBe(['VERIFICATION_APPROVED']);
    });
});

describe('email delivery', function () {
    it('emails a category only when the user’s preference allows it', function () {
        Notification::fake();

        $this->messaging->requestContact($this->requester, $this->athlete, ['message' => 'We would like to invite Aline to train.']);

        Notification::assertSentTo($this->guardian, PlatformNotification::class,
            fn (PlatformNotification $notification, array $channels): bool => in_array('mail', $channels, true));

        $this->guardian->forceFill(['notification_preferences' => ['requests' => ['email' => false]]])->save();
        $second = AthleteProfile::factory()->aged(15)->create(['owner_id' => $this->guardian->id]);
        $this->messaging->requestContact($this->requester, $second, ['message' => 'We would like to invite this athlete too.']);

        Notification::assertSentTo($this->guardian->fresh(), PlatformNotification::class,
            fn (PlatformNotification $notification, array $channels): bool => $notification->title !== 'New request to contact Aline'
                && $channels === ['database']);
    });
});

describe('notification endpoints', function () {
    beforeEach(function () {
        $this->messaging->requestContact($this->requester, $this->athlete, ['message' => 'We would like to invite Aline to train.']);
        $this->token = bearerFor($this->guardian);
    });

    it('lists notifications with the unread count', function () {
        $this->withToken($this->token)
            ->getJson('/api/v1/me/notifications')
            ->assertOk()
            ->assertJsonPath('meta.unread_count', 1)
            ->assertJsonPath('data.0.kind', 'CONTACT_REQUEST')
            ->assertJsonPath('data.0.href', '/dashboard')
            ->assertJsonPath('data.0.readAt', null)
            ->assertJsonStructure(['data' => [['id', 'kind', 'title', 'body', 'href', 'createdAt', 'readAt']]]);
    });

    it('marks one or all notifications as read and dismisses them', function () {
        $id = $this->guardian->notifications()->first()->id;

        $this->withToken($this->token)->postJson("/api/v1/me/notifications/{$id}/read")
            ->assertOk()
            ->assertJsonPath('data.id', $id);
        expect($this->guardian->unreadNotifications()->count())->toBe(0);

        $this->guardian->notifications()->update(['read_at' => null]);
        $this->withToken($this->token)->postJson('/api/v1/me/notifications/read-all')->assertNoContent();
        expect($this->guardian->unreadNotifications()->count())->toBe(0);

        $this->withToken($this->token)->deleteJson("/api/v1/me/notifications/{$id}")->assertNoContent();
        expect($this->guardian->notifications()->count())->toBe(0);
    });

    it('never touches someone else’s notifications', function () {
        $id = $this->guardian->notifications()->first()->id;

        $this->withToken(bearerFor($this->requester))
            ->postJson("/api/v1/me/notifications/{$id}/read")
            ->assertNotFound();

        expect($this->guardian->unreadNotifications()->count())->toBe(1);
    });

    it('stores email preferences per category', function () {
        $this->withToken($this->token)
            ->getJson('/api/v1/me/notification-preferences')
            ->assertOk()
            ->assertJsonPath('data.requests.email', true)
            ->assertJsonPath('data.messages.email', false);

        $this->withToken($this->token)
            ->putJson('/api/v1/me/notification-preferences', ['messages' => ['email' => true], 'requests' => ['email' => false]])
            ->assertOk()
            ->assertJsonPath('data.messages.email', true)
            ->assertJsonPath('data.requests.email', false)
            ->assertJsonPath('data.account.email', true);

        $this->withToken($this->token)
            ->putJson('/api/v1/me/notification-preferences', ['events' => ['email' => 'often']])
            ->assertStatus(422);
    });

    it('requires sign-in', function () {
        resetAuth();
        $this->withHeaders(['Authorization' => ''])->getJson('/api/v1/me/notifications')->assertUnauthorized();
    });
});
