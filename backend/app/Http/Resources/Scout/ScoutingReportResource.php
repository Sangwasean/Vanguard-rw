<?php

namespace App\Http\Resources\Scout;

use App\Models\ScoutingReport;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin ScoutingReport
 */
class ScoutingReportResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'sport' => $this->sport,
            'position' => $this->position,
            'observedOn' => $this->observed_on->toDateString(),
            'event' => $this->event ? ['id' => (string) $this->event->id, 'title' => $this->event->title] : null,
            'ratings' => (object) $this->ratings,
            'averageRating' => $this->averageRating(),
            'strengths' => $this->strengths ?? '',
            'weaknesses' => $this->weaknesses ?? '',
            'summary' => $this->summary,
            'recommendation' => $this->recommendation->value,
            'createdAt' => $this->created_at->toIso8601String(),
            'updatedAt' => $this->updated_at->toIso8601String(),
            'athlete' => AthleteSummary::of($this->athleteProfile),
        ];
    }
}
