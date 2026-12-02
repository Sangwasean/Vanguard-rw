<?php

namespace App\Http\Resources;

use App\Enums\Role;
use App\Models\AthleteVerification;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A verification submission. Owners see its status; admins also see who the athlete and guardian are.
 *
 * @mixin AthleteVerification
 */
class AthleteVerificationResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $isAdmin = (bool) $request->user()?->hasRole(Role::SuperAdmin);

        return [
            'id' => (string) $this->id,
            'documentType' => $this->document_type->value,
            'status' => $this->status->value,
            'rejectionReason' => $this->rejection_reason,
            'submittedAt' => $this->created_at,
            'reviewedAt' => $this->reviewed_at,
            $this->mergeWhen($isAdmin, fn (): array => [
                'athleteName' => trim($this->athleteProfile->first_name.' '.$this->athleteProfile->last_name),
                'athleteSlug' => $this->athleteProfile->slug,
                'guardianName' => $this->guardianName(),
                'selfManaged' => (bool) $this->athleteProfile->owner?->hasRole(Role::Athlete),
                'claimedDob' => $this->athleteProfile->date_of_birth->toDateString(),
                'submittedDob' => $this->claimed_date_of_birth->toDateString(),
                'documentDob' => $this->document_date_of_birth?->toDateString(),
                'documentAvailable' => $this->document_path !== null,
            ]),
        ];
    }

    private function guardianName(): string
    {
        $owner = $this->athleteProfile->owner;

        return trim(($owner->first_name ?? '').' '.($owner->last_name ?? '')) ?: $owner->email;
    }
}
