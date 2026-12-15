<?php

namespace App\Http\Resources;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * An event organiser's public profile. Never includes their email or phone.
 *
 * @mixin User
 */
class OrganizerProfileResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $profile = $this->organizerProfile;

        return [
            'id' => (string) $this->id,
            'name' => trim("{$this->first_name} {$this->last_name}") ?: 'Vanguard organiser',
            'avatarUrl' => $this->avatarUrl(),
            'organisation' => $profile?->organisation ?? '',
            'bio' => $profile?->bio ?? '',
            'sports' => $profile?->sports ?? [],
            'districts' => $profile?->districts ?? [],
            'memberSince' => $this->created_at?->toIso8601String(),
            'isMe' => $request->user('sanctum')?->is($this->resource) ?? false,
        ];
    }
}
