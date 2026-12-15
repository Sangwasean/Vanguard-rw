<?php

namespace App\Http\Resources\Registrar;

use App\Enums\Role;
use App\Models\AthleteRecordChange;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One entry in an athlete's change history: who did what, and when.
 *
 * @mixin AthleteRecordChange
 */
class AthleteRecordChangeResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $actor = $this->user;
        $organization = $actor?->hasRole(Role::Registrar) ? $actor->registrarOrganizations()->value('name') : null;

        return [
            'id' => (string) $this->id,
            'action' => $this->action,
            'changes' => $this->changes ?? [],
            'by' => $actor ? [
                'name' => trim("{$actor->first_name} {$actor->last_name}") ?: 'A Vanguard user',
                'avatarUrl' => $actor->avatarUrl(),
                'role' => $actor->account_type?->value,
                'organization' => $organization,
            ] : null,
            'at' => $this->created_at?->toIso8601String(),
        ];
    }
}
