<?php

namespace App\Http\Resources;

use App\Models\Message;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Message
 */
class MessageResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $conversation = $this->conversation;

        return [
            'id' => (string) $this->id,
            'fromMe' => $request->user()?->id === $this->sender_id,
            'senderRole' => $this->sender_id === $conversation->guardian_id ? 'guardian' : 'requester',
            'body' => $this->body,
            'trial' => $this->isTrialInvite() ? [
                'eventTitle' => $this->trial_event_title,
                'startsAt' => $this->trial_starts_at?->toIso8601String(),
                'venue' => $this->trial_venue,
                'response' => $this->trial_response,
            ] : null,
            'sentAt' => $this->created_at->toIso8601String(),
        ];
    }
}
