<?php

namespace App\Http\Resources;

use App\Models\AthleteProfile;
use App\Models\AthleteSport;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The public card for an athlete on an organization's roster: name, age and sports only.
 * Minors show only the initial of their last name, matching AthleteProfileResource for non-owners.
 *
 * @mixin AthleteProfile
 */
class RosterAthleteResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'slug' => $this->slug,
            'firstName' => $this->first_name,
            'lastName' => $this->isMinor() ? mb_substr($this->last_name, 0, 1).'.' : $this->last_name,
            'age' => $this->age(),
            'verified' => $this->isVerified(),
            'sports' => $this->sports->map(fn (AthleteSport $sport): string => $sport->sport)->values()->all(),
            'bestRank' => $this->whenHas('best_rank'),
        ];
    }
}
