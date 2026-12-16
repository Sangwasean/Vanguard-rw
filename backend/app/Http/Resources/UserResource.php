<?php

namespace App\Http\Resources;

use App\Enums\Role;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The signed-in user's own account, as returned by /me and onboarding.
 *
 * @mixin User
 */
class UserResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'email' => $this->email,
            'first_name' => $this->first_name,
            'last_name' => $this->last_name,
            'phone' => $this->phone,
            'gender' => $this->gender,
            'avatar_url' => $this->avatarUrl(),
            'email_verified_at' => $this->email_verified_at,
            'account_type' => $this->account_type?->value,
            'scout_status' => $this->hasRole(Role::Scout) ? $this->scoutApplication?->status->value : null,
            'coach_linked' => $this->hasRole(Role::Coach) ? $this->isLinkedCoach() : null,
            'organization_verified' => $this->hasRole(Role::OrgAdmin)
                ? Organization::query()->whereHas('admins', fn ($query) => $query->whereKey($this->id))->whereNotNull('verified_at')->exists()
                : null,
            'onboarding_goal' => $this->onboarding_goal,
            'is_onboarded' => $this->is_onboarded,
            'onboarding_step' => $this->onboarding_step,
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
