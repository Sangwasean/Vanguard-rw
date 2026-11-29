<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\AthleteProfile;
use App\Models\User;

class AthleteProfilePolicy
{
    /**
     * Owners always see their own profiles; scouts, clubs and admins see published ones.
     */
    public function view(User $user, AthleteProfile $profile): bool
    {
        return $this->owns($user, $profile)
            || ($profile->isPublished() && $user->canViewTalent());
    }

    /**
     * Only parents, guardians and adult athletes create athlete profiles.
     */
    public function create(User $user): bool
    {
        return $user->hasVerifiedEmail() && $user->hasRole(Role::Guardian);
    }

    public function update(User $user, AthleteProfile $profile): bool
    {
        return $this->owns($user, $profile);
    }

    public function delete(User $user, AthleteProfile $profile): bool
    {
        return $this->owns($user, $profile);
    }

    private function owns(User $user, AthleteProfile $profile): bool
    {
        return $profile->owner_id === $user->id;
    }
}
