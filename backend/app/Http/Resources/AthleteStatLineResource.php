<?php

namespace App\Http\Resources;

use App\Models\AthleteStatLine;
use App\Services\Rankings\SportStatistics;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A season of statistics with where it came from. Set `rank` with `additional()` style attributes before returning.
 *
 * @mixin AthleteStatLine
 */
class AthleteStatLineResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $definition = SportStatistics::for($this->sport);

        return [
            'id' => (string) $this->id,
            'sport' => $this->sport,
            'season' => $this->season,
            'source' => $this->source ?? AthleteStatLine::SOURCE_MANUAL,
            'metrics' => (object) $this->metrics,
            'rating' => $this->rating,
            'ratingLabel' => $definition['ratingLabel'],
            'qualified' => $this->qualified,
            'minSample' => $definition['minSample'],
            'organization' => $this->organization ? ['slug' => $this->organization->slug, 'name' => $this->organization->name] : null,
            'recordedAt' => $this->updated_at,
            'rank' => $this->whenHas('rank_summary'),
        ];
    }
}
