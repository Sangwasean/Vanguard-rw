<?php

namespace App\Http\Resources\Highlights;

use App\Models\PlayerHighlight;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A highlight with the address to embed it. Contact details of whoever added it are never included.
 *
 * @mixin PlayerHighlight
 */
class PlayerHighlightResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $user = $request->user();
        $owner = $this->athleteProfile->owner_id === $user?->id;
        $event = $this->event?->isPublicMatch() ? $this->event : null;
        $play = $this->action_id ? collect($event?->gameBoard?->action_log ?? [])->firstWhere('id', $this->action_id) : null;
        $competition = $event?->competitionSeason?->competition;

        return [
            'id' => (string) $this->id,
            'title' => $this->title,
            'description' => $this->description,
            'sport' => $this->sport,
            'category' => $this->category === 'VERIFIED' && (! $play || ! $event?->gameBoard?->isFinal()) ? null : $this->category,
            'position' => $this->position,
            'athlete' => ['slug' => $this->athleteProfile->slug, 'name' => $this->athleteProfile->publicName()],
            'competition' => $competition ? ['slug' => $competition->slug, 'name' => $competition->name] : null,
            'play' => $play ? ['id' => $play['id'], 'type' => $play['action']] : null,
            'provider' => $this->provider,
            'embedUrl' => $this->embedUrl(),
            'startSeconds' => $this->start_seconds,
            'status' => $this->status->value,
            'event' => $event ? ['id' => (string) $event->id, 'title' => $event->title] : null,
            'addedBy' => $this->addedBy ? trim("{$this->addedBy->first_name} {$this->addedBy->last_name}") : null,
            'mine' => $this->added_by_id === $user?->id,
            'canDelete' => $owner || $this->added_by_id === $user?->id,
            'createdAt' => $this->created_at->toIso8601String(),
        ];
    }
}
