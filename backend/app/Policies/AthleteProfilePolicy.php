<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\AthleteProfile;
use App\Models\User;

class AthleteProfilePolicy
{
    /**
     * Owners always see their own profiles; registrars and coaches see their organisation's athletes; scouts, clubs
     * and admins see published ones.
     */
    public function view(User $user, AthleteProfile $profile): bool
    {
        return $this->owns($user, $profile)
            || $user->isRegistrarFor($profile)
            || $user->isCoachFor($profile)
            || ($profile->isPublished() && $user->canSearchAthletes());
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

    /**
     * Coach notes are read by the athlete's coaches and registrars, and by the family, so nothing about a child is
     * written behind their parents' backs.
     */
    public function viewCoachNotes(User $user, AthleteProfile $profile): bool
    {
        return $this->owns($user, $profile)
            || $user->isCoachFor($profile)
            || $user->isRegistrarFor($profile);
    }

    /**
     * Evaluations: everyone who reads coach notes, plus scouts and clubs for published athletes (who only see the
     * evaluations a coach shared).
     */
    public function viewEvaluations(User $user, AthleteProfile $profile): bool
    {
        return $this->viewCoachNotes($user, $profile) || ($profile->isPublished() && $user->canViewTalent());
    }

    /**
     * Only the athlete's own coaches write notes.
     */
    public function addCoachNote(User $user, AthleteProfile $profile): bool
    {
        return $user->isCoachFor($profile);
    }

    public function update(User $user, AthleteProfile $profile): bool
    {
        return $this->owns($user, $profile);
    }

    public function publishMilestone(User $user, AthleteProfile $profile): bool
    {
        return $user->hasVerifiedEmail() && $user->ownsAthleteProfiles()
            && $this->owns($user, $profile) && $profile->isPublished();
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
