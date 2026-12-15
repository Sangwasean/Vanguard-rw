<?php

namespace App\Http\Resources\Coach;

use App\Models\Organization;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A coach's public profile with the clubs they coach at. Never includes their email or phone.
 *
 * @mixin User
 */
class CoachProfileResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $profile = $this->coachProfile;

        return [
            'id' => (string) $this->id,
            'name' => trim("{$this->first_name} {$this->last_name}") ?: 'Vanguard coach',
            'avatarUrl' => $this->avatarUrl(),
            'bio' => $profile?->bio ?? '',
            'sports' => $profile?->sports ?? [],
            'coachingTypes' => $profile?->coaching_types ?? [],
            'yearsExperience' => $profile?->years_experience,
            'qualifications' => $profile?->qualifications ?? '',
            'clubs' => $this->coachOrganizations->map(fn (Organization $organization): array => [
                'slug' => $organization->slug,
                'name' => $organization->name,
                'type' => $organization->type->value,
                'district' => $organization->district,
                'verified' => $organization->verified_at !== null,
                'title' => $organization->pivot->title,
                'since' => $organization->pivot->created_at?->toIso8601String(),
            ])->values()->all(),
            'memberSince' => $this->created_at?->toIso8601String(),
            'isMe' => $request->user()?->is($this->resource) ?? false,
        ];
    }
}
