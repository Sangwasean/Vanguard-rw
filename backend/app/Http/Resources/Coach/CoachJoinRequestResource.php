<?php

namespace App\Http\Resources\Coach;

use App\Models\CoachJoinRequest;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A coach's request to join a club. The club's admins see who is asking; the coach sees which club they asked.
 *
 * @mixin CoachJoinRequest
 */
class CoachJoinRequestResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'status' => $this->status->value,
            'message' => $this->message,
            'createdAt' => $this->created_at?->toIso8601String(),
            'respondedAt' => $this->responded_at?->toIso8601String(),
            'coach' => $this->whenLoaded('coach', fn (): array => [
                'id' => (string) $this->coach->id,
                'name' => trim("{$this->coach->first_name} {$this->coach->last_name}") ?: $this->coach->email,
                'avatarUrl' => $this->coach->avatarUrl(),
                'email' => $this->coach->email,
            ]),
            'organization' => $this->whenLoaded('organization', fn (): array => [
                'slug' => $this->organization->slug,
                'name' => $this->organization->name,
                'type' => $this->organization->type->value,
                'district' => $this->organization->district,
            ]),
        ];
    }
}
