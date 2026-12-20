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

        return [
            'id' => (string) $this->id,
            'title' => $this->title,
            'description' => $this->description,
            'sport' => $this->sport,
            'provider' => $this->provider,
            'embedUrl' => $this->embedUrl(),
            'startSeconds' => $this->start_seconds,
            'status' => $this->status->value,
            'event' => $this->event ? ['id' => (string) $this->event->id, 'title' => $this->event->title] : null,
            'addedBy' => $this->addedBy ? trim("{$this->addedBy->first_name} {$this->addedBy->last_name}") : null,
            'mine' => $this->added_by_id === $user?->id,
            'canDelete' => $owner || $this->added_by_id === $user?->id,
            'createdAt' => $this->created_at->toIso8601String(),
        ];
    }
}
