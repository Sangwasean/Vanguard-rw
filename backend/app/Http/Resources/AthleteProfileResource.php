<?php

namespace App\Http\Resources;

use App\Enums\Role;
use App\Models\AthleteMilestone;
use App\Models\AthleteProfile;
use App\Models\AthleteSport;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * An athlete portfolio in the shape the frontend `Athlete` type expects.
 *
 * Owners get every field. Everyone else gets an age instead of a date of birth, no cell or village,
 * and only the initial of a minor's last name.
 *
 * @mixin AthleteProfile
 */
class AthleteProfileResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $isOwner = $request->user()?->id === $this->owner_id;
        $hidesLastName = ! $isOwner && $this->isMinor();

        return [
            'id' => (string) $this->id,
            'slug' => $this->slug,
            'firstName' => $this->first_name,
            'lastName' => $hidesLastName ? mb_substr($this->last_name, 0, 1).'.' : $this->last_name,
            'age' => $this->age(),
            'gender' => $this->gender,
            'bio' => $this->bio ?? '',
            'heightCm' => $this->height_cm,
            'weightKg' => $this->weight_kg,
            'province' => $this->province,
            'district' => $this->district,
            'sector' => $this->sector ?? '',
            'verified' => $this->isVerified(),
            'published' => $this->isPublished(),
            'selfManaged' => $this->whenLoaded('owner', fn (): bool => $this->owner->hasRole(Role::Athlete)),
            'bestRank' => $this->whenHas('best_rank'),
            'affiliations' => [],
            'sports' => $this->sports->map(fn (AthleteSport $sport): array => [
                'sport' => $sport->sport,
                'isPrimary' => $sport->is_primary,
                'position' => $sport->position,
                'dominantSide' => $sport->dominant_side,
                'yearsPlaying' => $sport->years_playing,
                'style' => $sport->style,
                'attributes' => $this->sportAttributes($sport),
            ])->all(),
            'clips' => [],
            'milestones' => $this->milestones->map(fn (AthleteMilestone $milestone): array => [
                'id' => (string) $milestone->id,
                'sport' => $milestone->sport,
                'title' => $milestone->title,
                'achievedOn' => $milestone->achieved_on->toDateString(),
                'publishedAt' => $milestone->published_at?->toIso8601String(),
                'source' => $milestone->source,
                'verified' => $milestone->verified_at !== null,
            ])->all(),
            $this->mergeWhen($isOwner, fn (): array => [
                'isOwner' => true,
                'dateOfBirth' => $this->date_of_birth->toDateString(),
                'cell' => $this->cell,
                'village' => $this->village,
                'guardianRelationship' => $this->guardian_relationship,
            ]),
        ];
    }

    /**
     * Maps the stored style onto the attribute keys the frontend stat tiles read.
     *
     * @return array<string, string>
     */
    private function sportAttributes(AthleteSport $sport): array
    {
        return match (true) {
            $sport->style === null => [],
            $sport->sport === 'SWIMMING' => ['primaryStroke' => $sport->style],
            $sport->sport === 'TENNIS' => ['backhand' => $sport->style],
            default => [],
        };
    }
}
