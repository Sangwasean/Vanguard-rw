<?php

namespace App\Http\Resources\Coach;

use App\Models\AthleteCoachNote;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A coach note with its author's name and club. Contact details are never included.
 *
 * @mixin AthleteCoachNote
 */
class AthleteCoachNoteResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'body' => $this->body,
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
