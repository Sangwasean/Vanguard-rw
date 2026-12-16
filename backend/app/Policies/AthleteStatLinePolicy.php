<?php

namespace App\Policies;

use App\Models\AthleteProfile;
use App\Models\AthleteStatLine;
use App\Models\User;

/**
 * Statistics are recorded only by a registrar of the athlete's organisation, so scouts can trust them.
 */
class AthleteStatLinePolicy
{
    /**
     * The family, the athlete's registrars and coaches, and approved scouts and clubs (for published athletes) can
     * read stats.
     */
    public function viewAny(User $user, AthleteProfile $athlete): bool
    {
        return ($athlete->owner_id === $user->id && $athlete->owner_confirmed_at !== null)
            || $user->isRegistrarFor($athlete)
            || $user->isCoachFor($athlete)
            || ($athlete->isPublished() && $user->canViewTalent());
    }

    public function create(User $user, AthleteProfile $athlete): bool
    {
        return $user->isRegistrarFor($athlete);
    }

    /** Game-board lines are rebuilt from finalized matches, so only registrar-entered lines can be deleted. */
    public function delete(User $user, AthleteStatLine $line): bool
    {
        return $line->source !== AthleteStatLine::SOURCE_GAME && $user->isRegistrarFor($line->athleteProfile);
    }
}
