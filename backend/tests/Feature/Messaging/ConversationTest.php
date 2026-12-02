<?php

use App\Enums\Role;
use App\Models\AthleteProfile;
use App\Models\ContactRequest;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\Organization;
use App\Models\User;

beforeEach(function () {
    $athlete = AthleteProfile::factory()->aged(14)->create(['first_name' => 'Divine', 'last_name' => 'Ingabire']);
    $this->guardian = $athlete->owner;
    $this->guardian->update(['first_name' => 'Claudine', 'last_name' => 'Ingabire']);
    $this->club = User::factory()->withRole(Role::OrgAdmin)->create(['first_name' => 'Eric', 'last_name' => 'Mugisha']);
    Organization::factory()->verified()->administeredBy($this->club)->create();
    $this->conversation = Conversation::factory()->create([
        'contact_request_id' => ContactRequest::factory()->for($athlete)->create([
            'requester_id' => $this->club->id,
            'status' => 'APPROVED',
        ])->id,
    ]);
});

it('lists conversations for both participants with names each side may see', function () {
    Message::factory()->for($this->conversation)->create(['sender_id' => $this->club->id, 'body' => 'Hello Claudine']);
    Conversation::factory()->create();

    $this->withToken(bearerFor($this->club))
        ->getJson('/api/v1/conversations')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.viewerRole', 'requester')
        ->assertJsonPath('data.0.with.name', 'Claudine')
        ->assertJsonPath('data.0.athlete.name', 'Divine I.')
        ->assertJsonPath('data.0.lastMessage.body', 'Hello Claudine')
        ->assertJsonPath('data.0.unread', 0);

    resetAuth();

    $this->withToken(bearerFor($this->guardian))
        ->getJson('/api/v1/conversations')
        ->assertOk()
        ->assertJsonPath('data.0.viewerRole', 'guardian')
        ->assertJsonPath('data.0.with.name', 'Eric Mugisha')
        ->assertJsonPath('data.0.with.verified', true)
        ->assertJsonPath('data.0.athlete.name', 'Divine Ingabire')
        ->assertJsonPath('data.0.unread', 1);
});

it('lets both participants exchange messages that the other can read', function () {
    $this->withToken(bearerFor($this->club))
        ->postJson("/api/v1/conversations/{$this->conversation->id}/messages", ['body' => 'Can Divine join Saturday training?'])
        ->assertCreated()
        ->assertJsonPath('data.fromMe', true)
        ->assertJsonPath('data.senderRole', 'requester');

    resetAuth();

    $this->withToken(bearerFor($this->guardian))
        ->getJson("/api/v1/conversations/{$this->conversation->id}/messages")
        ->assertOk()
        ->assertJsonPath('data.0.body', 'Can Divine join Saturday training?')
        ->assertJsonPath('data.0.fromMe', false);
});

it('hides conversations from everyone else', function () {
    $outsider = User::factory()->withRole(Role::OrgAdmin)->create();
    $token = bearerFor($outsider);

    $this->withToken($token)->getJson("/api/v1/conversations/{$this->conversation->id}/messages")->assertForbidden();
    $this->withToken($token)->postJson("/api/v1/conversations/{$this->conversation->id}/messages", ['body' => 'Hi'])->assertForbidden();
    $this->withToken($token)->postJson("/api/v1/conversations/{$this->conversation->id}/close")->assertForbidden();
});

it('orders the thread by timestamp and uses message IDs to break ties', function () {
    $sentAt = now()->subMinute();
    $reply = Message::factory()->for($this->conversation)->create([
        'sender_id' => $this->guardian->id,
        'created_at' => $sentAt,
    ]);
    $sameTime = Message::factory()->for($this->conversation)->create([
        'sender_id' => $this->guardian->id,
        'body' => 'One more thing.',
        'created_at' => $sentAt,
    ]);
    $original = Message::factory()->for($this->conversation)->create([
        'sender_id' => $this->club->id,
        'created_at' => $sentAt->copy()->subMinute(),
    ]);

    $this->withToken(bearerFor($this->guardian))
        ->getJson("/api/v1/conversations/{$this->conversation->id}/messages")
        ->assertOk()
        ->assertJsonPath('data.0.id', (string) $original->id)
        ->assertJsonPath('data.1.id', (string) $reply->id)
        ->assertJsonPath('data.2.id', (string) $sameTime->id);

    $this->getJson('/api/v1/conversations')
        ->assertOk()
        ->assertJsonPath('data.0.lastMessage.body', 'One more thing.');
});

it('silences a requester who loses access to talent', function () {
    $this->club->forceFill(['account_type' => Role::Guardian])->save();

    $this->withToken(bearerFor($this->club))
        ->postJson("/api/v1/conversations/{$this->conversation->id}/messages", ['body' => 'Still there?'])
        ->assertForbidden();
});

it('lets the requester send a trial invite that only the guardian answers', function () {
    $invite = $this->withToken(bearerFor($this->club))
        ->postJson("/api/v1/conversations/{$this->conversation->id}/messages", ['trial' => [
            'eventTitle' => 'Gasabo U-15 trial',
            'startsAt' => now()->addDays(10)->toIso8601String(),
            'venue' => 'Kigali Pele Stadium',
        ]])
        ->assertCreated()
        ->assertJsonPath('data.trial.response', null)
        ->json('data.id');

    $this->withToken(bearerFor($this->club))
        ->postJson("/api/v1/conversations/{$this->conversation->id}/messages/{$invite}/trial-response", ['accepted' => true])
        ->assertForbidden();

    resetAuth();

    $this->withToken(bearerFor($this->guardian))
        ->postJson("/api/v1/conversations/{$this->conversation->id}/messages/{$invite}/trial-response", ['accepted' => true])
        ->assertOk()
        ->assertJsonPath('data.trial.response', 'ACCEPTED');

    $this->withToken(bearerFor($this->guardian))
        ->postJson("/api/v1/conversations/{$this->conversation->id}/messages/{$invite}/trial-response", ['accepted' => false])
        ->assertStatus(409)
        ->assertJsonPath('code', 'TRIAL_ALREADY_ANSWERED');
});

it('stops the guardian sending trial invites', function () {
    $this->withToken(bearerFor($this->guardian))
        ->postJson("/api/v1/conversations/{$this->conversation->id}/messages", ['trial' => [
            'eventTitle' => 'Trial',
            'startsAt' => now()->addDays(3)->toIso8601String(),
            'venue' => 'Pitch',
        ]])
        ->assertForbidden();
});

it('scopes trial responses to messages in the same conversation', function () {
    $otherInvite = Message::factory()->trialInvite()->create();

    $this->withToken(bearerFor($this->guardian))
        ->postJson("/api/v1/conversations/{$this->conversation->id}/messages/{$otherInvite->id}/trial-response", ['accepted' => true])
        ->assertNotFound();
});

it('stops all messages once either side closes the conversation', function () {
    $this->withToken(bearerFor($this->guardian))
        ->postJson("/api/v1/conversations/{$this->conversation->id}/close")
        ->assertOk()
        ->assertJsonPath('data.closed', true)
        ->assertJsonPath('data.closedByMe', true);

    resetAuth();

    $this->withToken(bearerFor($this->club))
        ->postJson("/api/v1/conversations/{$this->conversation->id}/messages", ['body' => 'Hello?'])
        ->assertStatus(409)
        ->assertJsonPath('code', 'CONVERSATION_CLOSED');
});

it('clears the unread count when a participant reads the thread', function () {
    Message::factory()->for($this->conversation)->count(2)->create(['sender_id' => $this->club->id]);
    $token = bearerFor($this->guardian);

    $this->withToken($token)->postJson("/api/v1/conversations/{$this->conversation->id}/read")->assertOk();

    $this->travel(1)->seconds();

    $this->withToken($token)
        ->getJson("/api/v1/conversations/{$this->conversation->id}")
        ->assertOk()
        ->assertJsonPath('data.unread', 0);
});

it('rejects empty and oversized messages', function () {
    $token = bearerFor($this->club);

    $this->withToken($token)
        ->postJson("/api/v1/conversations/{$this->conversation->id}/messages", ['body' => '   '])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['body']);

    $this->withToken($token)
        ->postJson("/api/v1/conversations/{$this->conversation->id}/messages", ['body' => str_repeat('a', 1001)])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['body']);
});
