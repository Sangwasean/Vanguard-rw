<?php

namespace App\Http\Resources\Registrar;

use App\Models\AthleteMilestone;
use App\Models\AthleteProfile;
use App\Models\AthleteSport;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A profile a registrar entered, shown to the family who must confirm it. It is their athlete, so they see every detail.
 *
 * @mixin AthleteProfile
 */
class AthleteClaimResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'slug' => $this->slug,
            'firstName' => $this->first_name,
            'lastName' => $this->last_name,
            'dateOfBirth' => $this->date_of_birth->toDateString(),
            'age' => $this->age(),
            'isMinor' => $this->isMinor(),
            'gender' => $this->gender,
            'district' => $this->district,
            'sector' => $this->sector,
            'sports' => $this->sports->map(fn (AthleteSport $sport): array => [
                'sport' => $sport->sport,
                'isPrimary' => $sport->is_primary,
                'position' => $sport->position,
                'dominantSide' => $sport->dominant_side,
                'yearsPlaying' => $sport->years_playing,
                'style' => $sport->style,
            ])->all(),
            'milestones' => $this->milestones->map(fn (AthleteMilestone $milestone): array => [
                'title' => $milestone->title,
                'sport' => $milestone->sport,
                'achievedOn' => $milestone->achieved_on->toDateString(),
            ])->all(),
            'organization' => $this->managingOrganization ? [
                'slug' => $this->managingOrganization->slug,
                'name' => $this->managingOrganization->name,
            ] : null,
            'registrarName' => $this->createdBy?->first_name,
            'createdAt' => $this->created_at?->toIso8601String(),
        ];
    }
}
