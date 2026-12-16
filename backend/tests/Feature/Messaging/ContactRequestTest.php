<?php

use App\Enums\ContactRequestStatus;
use App\Enums\Role;
use App\Models\AthleteProfile;
use App\Models\ContactRequest;
use App\Models\Conversation;
use App\Models\Organization;
use App\Models\User;

beforeEach(function () {
    $this->athlete = AthleteProfile::factory()->aged(15)->create(['last_name' => 'Uwimana']);
    $this->guardian = $this->athlete->owner;
    $this->guardian->update(['first_name' => 'Marie', 'last_name' => 'Uwimana', 'phone' => '+250788000000']);
    $this->club = User::factory()->withRole(Role::OrgAdmin)->create(['first_name' => 'Patrick', 'last_name' => 'Habimana']);
    Organization::factory()->verified()->administeredBy($this->club)->create();
});

function requestContact(User $requester, AthleteProfile $athlete, array $payload = [])
{
    return test()->withToken(bearerFor($requester))->postJson(
        "/api/v1/athletes/{$athlete->slug}/contact-requests",
        $payload + ['message' => 'We would like to invite your athlete to train with our academy.'],
    );
}

describe('sending', function () {
    it('identifies a self-managing athlete as the recipient and chat participant', function () {
        $adult = User::factory()->withRole(Role::Athlete)->create();
        $athlete = AthleteProfile::factory()->aged(21)->for($adult, 'owner')->create();

        requestContact($this->club, $athlete)->assertCreated()->assertJsonPath('data.recipientIsAthlete', true);
        $contactRequest = ContactRequest::query()->where('athlete_profile_id', $athlete->id)->sole();
        resetAuth();

        $this->withToken(bearerFor($adult))
            ->postJson("/api/v1/contact-requests/{$contactRequest->id}/decision", ['decision' => 'approve'])
            ->assertOk();
        resetAuth();

        $this->withToken(bearerFor($this->club))->getJson('/api/v1/conversations')
            ->assertOk()
            ->assertJsonPath('data.0.recipientIsAthlete', true)
            ->assertJsonPath('data.0.with.role', 'ATHLETE');
    });

    it('sends a pending request to the athlete’s guardian', function () {
        requestContact($this->club, $this->athlete)
            ->assertCreated()
            ->assertJsonPath('data.status', 'PENDING')
            ->assertJsonPath('data.recipientIsAthlete', false)
            ->assertJsonPath('data.athlete.lastName', 'U.')
            ->assertJsonPath('data.guardian.name', 'Marie')
            ->assertJsonPath('data.conversationId', null);

        expect(ContactRequest::sole()->guardian_id)->toBe($this->guardian->id);
    });

    it('never shows the requester the guardian’s surname or contact details', function () {
        $response = requestContact($this->club, $this->athlete)->assertCreated();

        expect($response->json('data.guardian'))->toBe(['id' => (string) $this->guardian->id, 'name' => 'Marie', 'avatarUrl' => null])
            ->and($response->getContent())->not->toContain('+250788000000')
            ->and($response->getContent())->not->toContain($this->guardian->email)
            ->and($response->json('data.athlete'))->not->toHaveKeys(['dateOfBirth', 'village', 'cell']);
    });

    it('can carry a structured trial invite', function () {
        requestContact($this->club, $this->athlete, ['trial' => [
            'eventTitle' => 'U-17 open tryout',
            'startsAt' => now()->addWeek()->toIso8601String(),
            'venue' => 'Remera Community Pitch',
        ]])
            ->assertCreated()
            ->assertJsonPath('data.trial.eventTitle', 'U-17 open tryout')
            ->assertJsonPath('data.trial.venue', 'Remera Community Pitch');
    });

    it('refuses accounts that cannot view talent', function (?Role $role) {
        $user = $role ? User::factory()->withRole($role)->create() : User::factory()->create();

        requestContact($user, $this->athlete)->assertForbidden();

        expect(ContactRequest::count())->toBe(0);
    })->with([
        'guardian' => [Role::Guardian],
        'unvetted scout' => [Role::Scout],
        'event organiser' => [Role::EventOrganizer],
        'no role' => [null],
    ]);

    it('refuses unpublished athletes', function () {
        $hidden = AthleteProfile::factory()->unpublished()->create();

        requestContact($this->club, $hidden)->assertForbidden();
    });

    it('blocks a second request while one is pending', function () {
        ContactRequest::factory()->for($this->athlete)->create(['requester_id' => $this->club->id]);

        requestContact($this->club, $this->athlete)
            ->assertStatus(409)
            ->assertJsonPath('code', 'CONTACT_REQUEST_PENDING');
    });

    it('blocks asking again within the cooldown after a denial', function () {
        ContactRequest::factory()->for($this->athlete)->denied(now()->subDays(5))->create(['requester_id' => $this->club->id]);

        requestContact($this->club, $this->athlete)
            ->assertStatus(409)
            ->assertJsonPath('code', 'CONTACT_RECENTLY_DENIED');
    });

    it('allows asking again after the cooldown', function () {
        ContactRequest::factory()->for($this->athlete)->denied(now()->subDays(31))->create(['requester_id' => $this->club->id]);

        requestContact($this->club, $this->athlete)->assertCreated();
    });

    it('blocks a new request while an approved conversation is open', function () {
        Conversation::factory()->create([
            'contact_request_id' => ContactRequest::factory()->for($this->athlete)->create([
                'requester_id' => $this->club->id,
                'status' => ContactRequestStatus::Approved,
            ])->id,
        ]);

        requestContact($this->club, $this->athlete)
            ->assertStatus(409)
            ->assertJsonPath('code', 'CONTACT_ALREADY_APPROVED');
    });

    it('validates the message and trial invite', function () {
        requestContact($this->club, $this->athlete, [
            'message' => 'Hi',
            'trial' => ['eventTitle' => 'Tryout', 'startsAt' => now()->subDay()->toIso8601String()],
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['message', 'trial.startsAt', 'trial.venue']);
    });
});

describe('deciding', function () {
    it('opens a conversation seeded with the request when the guardian approves', function () {
        $contactRequest = ContactRequest::factory()->for($this->athlete)->withTrialInvite()->create(['requester_id' => $this->club->id]);

        $response = $this->withToken(bearerFor($this->guardian))
            ->postJson("/api/v1/contact-requests/{$contactRequest->id}/decision", ['decision' => 'approve'])
            ->assertOk()
            ->assertJsonPath('data.status', 'APPROVED')
            ->assertJsonPath('data.athlete.lastName', 'Uwimana')
            ->assertJsonPath('data.requester.name', 'Patrick Habimana');

        $conversation = Conversation::sole();
        expect($response->json('data.conversationId'))->toBe((string) $conversation->id)
            ->and($conversation->guardian_id)->toBe($this->guardian->id)
            ->and($conversation->requester_id)->toBe($this->club->id)
            ->and($conversation->messages()->count())->toBe(2)
            ->and($conversation->messages()->first()->body)->toBe($contactRequest->message)
            ->and($conversation->messages()->get()->last()->isTrialInvite())->toBeTrue();
    });

    it('records a denial without opening a conversation', function () {
        $contactRequest = ContactRequest::factory()->for($this->athlete)->create(['requester_id' => $this->club->id]);

        $this->withToken(bearerFor($this->guardian))
            ->postJson("/api/v1/contact-requests/{$contactRequest->id}/decision", ['decision' => 'deny'])
            ->assertOk()
            ->assertJsonPath('data.status', 'DENIED');

        expect(Conversation::count())->toBe(0)
            ->and($contactRequest->fresh()->decided_at)->not->toBeNull();
    });

    it('lets only the athlete’s guardian decide', function () {
        $contactRequest = ContactRequest::factory()->for($this->athlete)->create(['requester_id' => $this->club->id]);

        $this->withToken(bearerFor($this->club))
            ->postJson("/api/v1/contact-requests/{$contactRequest->id}/decision", ['decision' => 'approve'])
            ->assertForbidden();

        resetAuth();

        $this->withToken(bearerFor(User::factory()->guardian()->create()))
            ->postJson("/api/v1/contact-requests/{$contactRequest->id}/decision", ['decision' => 'approve'])
            ->assertForbidden();

        expect($contactRequest->fresh()->isPending())->toBeTrue();
    });

    it('refuses to decide twice', function () {
        $contactRequest = ContactRequest::factory()->for($this->athlete)->denied()->create(['requester_id' => $this->club->id]);

        $this->withToken(bearerFor($this->guardian))
            ->postJson("/api/v1/contact-requests/{$contactRequest->id}/decision", ['decision' => 'approve'])
            ->assertStatus(409)
            ->assertJsonPath('code', 'CONTACT_REQUEST_DECIDED');

        expect(Conversation::count())->toBe(0);
    });
});

describe('listing', function () {
    it('shows guardians the requests they received, pending first', function () {
        $decided = ContactRequest::factory()->for($this->athlete)->denied()->create();
        $pending = ContactRequest::factory()->for($this->athlete)->create();
        ContactRequest::factory()->create();

        $this->withToken(bearerFor($this->guardian))
            ->getJson('/api/v1/contact-requests')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', (string) $pending->id)
            ->assertJsonPath('data.1.id', (string) $decided->id)
            ->assertJsonPath('data.0.guardian', null);
    });

    it('shows requesters the requests they sent', function () {
        ContactRequest::factory()->for($this->athlete)->create(['requester_id' => $this->club->id]);
        ContactRequest::factory()->create();

        $this->withToken(bearerFor($this->club))
            ->getJson('/api/v1/contact-requests?box=sent')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.athlete.lastName', 'U.');
    });
});
