<?php

namespace App\Policies;

use App\Models\AthleteProfile;
use App\Models\ContactRequest;
use App\Models\User;

class ContactRequestPolicy
{
    /**
     * Vetted scouts, clubs and admins may ask about any published athlete.
     */
    public function create(User $user, AthleteProfile $athlete): bool
    {
        return $user->canViewTalent() && $athlete->isPublished();
    }

    /**
     * Only the guardian who manages the athlete answers a request.
     */
    public function decide(User $user, ContactRequest $contactRequest): bool
    {
        return $contactRequest->guardian_id === $user->id;
    }
}
