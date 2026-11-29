<?php

namespace App\Services\Messaging;

use App\Enums\ContactRequestStatus;
use App\Exceptions\ContactNotAllowedException;
use App\Models\AthleteProfile;
use App\Models\ContactRequest;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * Guardian consent rules: nobody talks about an athlete until the guardian approves, and the guardian sees every message.
 */
class MessagingService
{
    /**
     * @param  array{message: string, trial?: array{eventTitle: string, startsAt: string, venue: string}|null}  $payload
     */
    public function requestContact(User $requester, AthleteProfile $athlete, array $payload): ContactRequest
    {
        if ($athlete->owner_id === $requester->id) {
            throw ContactNotAllowedException::ownAthlete();
        }

        return DB::transaction(function () use ($requester, $athlete, $payload): ContactRequest {
            $previous = ContactRequest::query()
                ->where('athlete_profile_id', $athlete->id)
                ->where('requester_id', $requester->id)
                ->latest('id')
                ->lockForUpdate()
                ->first();

            if ($previous?->status === ContactRequestStatus::Pending) {
                throw ContactNotAllowedException::requestPending();
            }

            if ($previous?->status === ContactRequestStatus::Approved && $previous->conversation && ! $previous->conversation->isClosed()) {
                throw ContactNotAllowedException::alreadyConnected();
            }

            if ($previous?->status === ContactRequestStatus::Denied
                && $previous->decided_at?->gt(now()->subDays(ContactRequest::DENIAL_COOLDOWN_DAYS))) {
                throw ContactNotAllowedException::recentlyDenied();
            }

            $trial = $payload['trial'] ?? null;

            $contactRequest = new ContactRequest([
                'message' => $payload['message'],
                'trial_event_title' => $trial['eventTitle'] ?? null,
                'trial_starts_at' => $trial['startsAt'] ?? null,
                'trial_venue' => $trial['venue'] ?? null,
            ]);
            $contactRequest->athleteProfile()->associate($athlete);
            $contactRequest->requester()->associate($requester);
            $contactRequest->guardian_id = $athlete->owner_id;
            $contactRequest->status = ContactRequestStatus::Pending;
            $contactRequest->save();

            return $contactRequest;
        });
    }

    /**
     * Approving opens a conversation seeded with the request message and any trial invite.
     */
    public function approve(ContactRequest $contactRequest): ContactRequest
    {
        return DB::transaction(function () use ($contactRequest): ContactRequest {
            $this->markDecided($contactRequest, ContactRequestStatus::Approved);

            $conversation = new Conversation;
            $conversation->contactRequest()->associate($contactRequest);
            $conversation->athlete_profile_id = $contactRequest->athlete_profile_id;
            $conversation->requester_id = $contactRequest->requester_id;
            $conversation->guardian_id = $contactRequest->guardian_id;
            $conversation->guardian_last_read_at = now();
            $conversation->save();

            $this->storeMessage($conversation, $contactRequest->requester_id, ['body' => $contactRequest->message]);

            if ($contactRequest->hasTrialInvite()) {
                $this->storeMessage($conversation, $contactRequest->requester_id, [
                    'trial_event_title' => $contactRequest->trial_event_title,
                    'trial_starts_at' => $contactRequest->trial_starts_at,
                    'trial_venue' => $contactRequest->trial_venue,
                ]);
            }

            return $contactRequest->setRelation('conversation', $conversation);
        });
    }

    public function deny(ContactRequest $contactRequest): ContactRequest
    {
        return DB::transaction(fn (): ContactRequest => $this->markDecided($contactRequest, ContactRequestStatus::Denied));
    }

    /**
     * @param  array{body?: string|null, trial_event_title?: string|null, trial_starts_at?: mixed, trial_venue?: string|null}  $content
     */
    public function sendMessage(Conversation $conversation, User $sender, array $content): Message
    {
        if ($conversation->isClosed()) {
            throw ContactNotAllowedException::conversationClosed();
        }

        $message = $this->storeMessage($conversation, $sender->id, $content);
        $this->markRead($conversation, $sender);

        return $message;
    }

    public function respondToTrial(Message $message, bool $accepted): Message
    {
        if ($message->conversation->isClosed()) {
            throw ContactNotAllowedException::conversationClosed();
        }

        if ($message->trial_response !== null) {
            throw ContactNotAllowedException::trialAlreadyAnswered();
        }

        $message->trial_response = $accepted ? Message::TRIAL_ACCEPTED : Message::TRIAL_DECLINED;
        $message->save();

        return $message;
    }

    public function markRead(Conversation $conversation, User $reader): void
    {
        $column = $conversation->isGuardian($reader) ? 'guardian_last_read_at' : 'requester_last_read_at';
        $conversation->forceFill([$column => now()])->save();
    }

    public function close(Conversation $conversation, User $closedBy): Conversation
    {
        if (! $conversation->isClosed()) {
            $conversation->forceFill(['closed_at' => now(), 'closed_by_id' => $closedBy->id])->save();
        }

        return $conversation;
    }

    private function markDecided(ContactRequest $contactRequest, ContactRequestStatus $status): ContactRequest
    {
        $locked = ContactRequest::query()->lockForUpdate()->findOrFail($contactRequest->id);

        if (! $locked->isPending()) {
            throw ContactNotAllowedException::alreadyDecided();
        }

        $contactRequest->status = $status;
        $contactRequest->decided_at = now();
        $contactRequest->save();

        return $contactRequest;
    }

    /**
     * @param  array<string, mixed>  $content
     */
    private function storeMessage(Conversation $conversation, int $senderId, array $content): Message
    {
        $message = new Message($content);
        $message->conversation()->associate($conversation);
        $message->sender_id = $senderId;
        $message->save();

        $conversation->forceFill(['last_message_at' => $message->created_at])->save();

        return $message;
    }
}
