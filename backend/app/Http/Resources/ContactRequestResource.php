<?php

namespace App\Http\Resources;

use App\Enums\ContactRequestStatus;
use App\Enums\Role;
use App\Http\Resources\Concerns\DescribesParticipants;
use App\Models\ContactRequest;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A contact request as its guardian or its requester sees it.
 *
 * @mixin ContactRequest
 */
class ContactRequestResource extends JsonResource
{
    use DescribesParticipants;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $viewerIsGuardian = $request->user()?->id === $this->guardian_id;

        return [
            'id' => (string) $this->id,
            'status' => $this->status->value,
            'message' => $this->message,
            'trial' => $this->hasTrialInvite() ? [
                'eventTitle' => $this->trial_event_title,
                'startsAt' => $this->trial_starts_at?->toIso8601String(),
                'venue' => $this->trial_venue,
            ] : null,
            'athlete' => new AthleteProfileResource($this->athleteProfile),
            'requester' => $this->requesterSummary($this->requester),
            'guardian' => $viewerIsGuardian ? null : $this->guardianSummary($this->guardian, withPhoto: $this->status === ContactRequestStatus::Approved),
            'recipientIsAthlete' => $this->guardian->hasRole(Role::Athlete),
            'conversationId' => $this->conversation ? (string) $this->conversation->id : null,
            'sentAt' => $this->created_at->toIso8601String(),
            'decidedAt' => $this->decided_at?->toIso8601String(),
        ];
    }
}
