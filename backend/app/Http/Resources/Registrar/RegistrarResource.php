<?php

namespace App\Http\Resources\Registrar;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A registrar as their organisation's admins see them.
 *
 * @mixin User
 */
class RegistrarResource extends JsonResource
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
            'appointedAt' => $this->pivot?->created_at?->toIso8601String(),
        ];
    }
}
