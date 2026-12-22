<?php

namespace App\Http\Resources\Spotlights;

use App\Models\Spotlight;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A spotlight as shown publicly. Minors appear with their last initial only, and never with their age or school.
 *
 * @mixin Spotlight
 */
class SpotlightResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $athlete = $this->athleteProfile;

        return [
            'id' => (string) $this->id,
            'category' => $this->category->value,
            'categoryLabel' => $this->category->label(),
            'sport' => $this->sport,
            'periodStart' => $this->period_start->toDateString(),
            'periodEnd' => $this->period_end->toDateString(),
            'headline' => $this->headline,
            'reason' => $this->reason,
            'stats' => (object) ($this->stats ?? []),
            'status' => $this->status->value,
            'publishedAt' => $this->published_at?->toIso8601String(),
            'team' => $this->organization_id ? [
                'name' => $this->organization->name, 'slug' => $this->organization->slug, 'district' => $this->organization->district,
            ] : null,
            'athlete' => $athlete ? [
                'slug' => $athlete->slug,
                'name' => $athlete->publicName(),
                'district' => $athlete->district,
                'position' => $athlete->sports->firstWhere('sport', $this->sport)?->position,
            ] : null,
        ];
    }
}
