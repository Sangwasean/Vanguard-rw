<?php

namespace App\Http\Resources;

use App\Enums\RosterInitiator;
use App\Models\OrganizationRosterEntry;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A roster entry as seen by the organization's administrators or by the athlete's guardian.
 * The athlete card uses the same privacy rules as the public roster.
 *
 * @mixin OrganizationRosterEntry
 */
class RosterEntryResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'status' => $this->status->value,
            'initiatedBy' => ($this->initiated_by ?? RosterInitiator::Organization)->value,
            'invitedAt' => $this->created_at->toIso8601String(),
            'respondedAt' => $this->responded_at?->toIso8601String(),
            'organization' => $this->whenLoaded('organization', fn (): array => [
                'slug' => $this->organization->slug,
                'name' => $this->organization->name,
                'type' => $this->organization->type->value,
                'verified' => $this->organization->verified_at !== null,
            ]),
            'athlete' => new RosterAthleteResource($this->whenLoaded('athleteProfile')),
        ];
    }
}
