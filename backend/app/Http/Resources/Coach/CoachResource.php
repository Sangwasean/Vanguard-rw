<?php

namespace App\Http\Resources\Coach;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A coach as their organisation's admins see them.
 *
 * @mixin User
 */
class CoachResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'name' => trim("{$this->first_name} {$this->last_name}") ?: $this->email,
            'avatarUrl' => $this->avatarUrl(),
            'email' => $this->email,
            'title' => $this->pivot?->title,
            'appointedAt' => $this->pivot?->created_at?->toIso8601String(),
        ];
    }
}
