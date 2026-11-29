<?php

use App\Enums\Role;
use App\Models\ContactMessage;
use App\Models\User;
use App\Notifications\ContactMessageReceived;
use Illuminate\Notifications\AnonymousNotifiable;
use Illuminate\Support\Facades\Notification;

function contactPayload(array $overrides = []): array
{
    return array_merge([
        'topic' => 'safeguarding',
        'name' => 'Marie Uwase',
        'email' => 'marie@example.com',
        'phone' => '+250 788 123 456',
        'organization' => 'Remera Football Academy',
        'message' => 'Please remove my daughter’s old profile photo.',
    ], $overrides);
}

beforeEach(function () {
    Notification::fake();
    config(['vanguard.support_email' => 'support@vanguard.test']);
});

it('stores the message, returns a reference and emails the support inbox', function () {
    $response = $this->postJson('/api/v1/contact', contactPayload())
        ->assertCreated()
        ->assertJsonPath('message', 'Your message was received.');

    $reference = $response->json('data.reference');
    expect($reference)->toMatch('/^VG-[2-9A-HJ-NP-Z]{6}$/');

    $stored = ContactMessage::sole();
    expect($stored->reference)->toBe($reference)
        ->and($stored->topic->value)->toBe('safeguarding')
        ->and($stored->email)->toBe('marie@example.com')
        ->and($stored->ip_hash)->toHaveLength(64)
        ->and($stored->ip_hash)->not->toBe('127.0.0.1');

    Notification::assertSentTo(
        new AnonymousNotifiable,
        ContactMessageReceived::class,
        fn (ContactMessageReceived $notification, array $channels, AnonymousNotifiable $notifiable): bool => $notifiable->routes['mail'] === 'support@vanguard.test'
            && $notification->contactMessage->is($stored),
    );
});

it('puts the reference and reply-to address in the email', function () {
    $this->postJson('/api/v1/contact', contactPayload())->assertCreated();

    Notification::assertSentTo(new AnonymousNotifiable, ContactMessageReceived::class, function (ContactMessageReceived $notification): bool {
        $mail = $notification->toMail(new AnonymousNotifiable);

        return str_contains($mail->subject, $notification->contactMessage->reference)
            && $mail->replyTo[0][0] === 'marie@example.com';
    });
});

it('links the message to the account when the sender is signed in', function () {
    $user = User::factory()->guardian()->create();

    $this->withToken(bearerFor($user))->postJson('/api/v1/contact', contactPayload())->assertCreated();

    expect(ContactMessage::sole()->user_id)->toBe($user->id);
});

it('validates the form', function () {
    $this->postJson('/api/v1/contact', contactPayload(['topic' => 'sales', 'email' => 'nope', 'message' => 'Too short']))
        ->assertStatus(422)
        ->assertJsonValidationErrors(['topic', 'email', 'message']);

    expect(ContactMessage::count())->toBe(0);
    Notification::assertNothingSent();
});

it('rejects bots that fill the hidden field', function () {
    $this->postJson('/api/v1/contact', contactPayload(['website' => 'https://spam.example']))
        ->assertStatus(422);

    expect(ContactMessage::count())->toBe(0);
});

it('limits how often one address can send', function () {
    foreach (range(1, 5) as $attempt) {
        $this->postJson('/api/v1/contact', contactPayload())->assertCreated();
    }

    $this->postJson('/api/v1/contact', contactPayload())->assertTooManyRequests();
});

it('lets platform admins list and resolve messages', function () {
    $older = ContactMessage::factory()->create();
    $newer = ContactMessage::factory()->create();
    $token = bearerFor(User::factory()->withRole(Role::SuperAdmin)->create());

    $this->withToken($token)->getJson('/api/v1/admin/contact-messages')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.reference', $newer->reference);

    $this->withToken($token)->postJson("/api/v1/admin/contact-messages/{$older->id}/handled")
        ->assertOk();

    $this->withToken($token)->getJson('/api/v1/admin/contact-messages?unhandled=1')
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.reference', $newer->reference);
});

it('hides messages from everyone except platform admins', function (Role $role) {
    ContactMessage::factory()->create();

    $this->withToken(bearerFor(User::factory()->withRole($role)->create()))
        ->getJson('/api/v1/admin/contact-messages')
        ->assertForbidden();
})->with([Role::Guardian, Role::Scout, Role::OrgAdmin, Role::EventOrganizer]);
