<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\AthleteProfile;
use App\Models\User;

class AthleteProfilePolicy
{
    /**
     * Owners always see their own profiles; registrars see athletes they manage; scouts, clubs and admins see
     * published ones.
     */
    public function view(User $user, AthleteProfile $profile): bool
    {
        return $this->owns($user, $profile)
            || $user->isRegistrarFor($profile)
            || ($profile->isPublished() && $user->canViewTalent());
    }

    /**
     * The change history: the owner, the registrars who manage the athlete, and platform admins.
     */
    public function viewHistory(User $user, AthleteProfile $profile): bool
    {
        return $this->owns($user, $profile)
            || $user->isRegistrarFor($profile)
            || $user->hasRole(Role::SuperAdmin);
    }

    /**
     * Only parents, guardians and adult athletes create athlete profiles; an athlete account manages one profile.
     */
    public function create(User $user): bool
    {
        if (! $user->hasVerifiedEmail() || ! $user->ownsAthleteProfiles()) {
            return false;
        }

        return ! $user->hasRole(Role::Athlete) || ! $user->athleteProfiles()->exists();
    }

    public function update(User $user, AthleteProfile $profile): bool
    {
        return $this->owns($user, $profile);
    }

    public function delete(User $user, AthleteProfile $profile): bool
    {
        return $this->owns($user, $profile);
    }

    /**
     * Ownership starts when the family confirms the profile; a registrar-entered profile is not theirs to edit before.
     */
    private function owns(User $user, AthleteProfile $profile): bool
    {
        return $profile->owner_id === $user->id && $profile->owner_confirmed_at !== null;
    }
}
