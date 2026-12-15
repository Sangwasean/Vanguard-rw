<?php

namespace App\Http\Resources;

use App\Models\ScoutApplication;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A scout application. The applicant block is only included when the user relation is loaded (the admin queue).
 *
 * @mixin ScoutApplication
 */
class ScoutApplicationResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'organisation' => $this->organisation,
            'scout_role' => $this->scout_role,
            'phone' => $this->phone,
            'reference' => $this->reference,
            'reason' => $this->reason,
            'status' => $this->status->value,
            'rejection_reason' => $this->rejection_reason,
            'reviewed_at' => $this->reviewed_at,
            'submitted_at' => $this->updated_at,
            'applicant' => $this->whenLoaded('user', fn (): array => [
                'id' => $this->user->id,
                'name' => trim("{$this->user->first_name} {$this->user->last_name}") ?: null,
                'email' => $this->user->email,
                'avatar_url' => $this->user->avatarUrl(),
            ]),
        ];
    }
}
