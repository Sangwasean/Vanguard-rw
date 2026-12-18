<?php

namespace App\Http\Resources\Coach;

use App\Models\PlayerEvaluation;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A coach evaluation with its author and club. Contact details are never included.
 *
 * @mixin PlayerEvaluation
 */
class PlayerEvaluationResource extends JsonResource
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
            'evaluatedOn' => $this->evaluated_on->toDateString(),
            'period' => $this->period,
            'event' => $this->event ? ['id' => (string) $this->event->id, 'title' => $this->event->title] : null,
            'ratings' => collect(PlayerEvaluation::ATTRIBUTES)
                ->filter(fn (string $key): bool => isset($this->ratings[$key]))
                ->map(fn (string $key): array => ['key' => $key, 'score' => $this->ratings[$key]['score'], 'evidence' => $this->ratings[$key]['evidence']])
                ->values()->all(),
            'overall' => $this->overall,
            'strengths' => $this->strengths,
            'areasToImprove' => $this->areas_to_improve,
            'summary' => $this->summary,
            'sharedWithScouts' => $this->shared_with_scouts,
            'author' => $this->author ? [
                'id' => (string) $this->author->id,
                'name' => trim("{$this->author->first_name} {$this->author->last_name}") ?: 'Coach',
                'avatarUrl' => $this->author->avatarUrl(),
            ] : null,
            'organization' => ['slug' => $this->organization->slug, 'name' => $this->organization->name],
            'mine' => $this->author_id === $request->user()?->id,
            'createdAt' => $this->created_at->toIso8601String(),
        ];
    }
}
