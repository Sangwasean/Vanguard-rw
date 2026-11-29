<?php

namespace App\Policies;

use App\Models\OrganizationRosterEntry;
use App\Models\User;

class OrganizationRosterEntryPolicy
{
    /**
     * Only the parent, guardian or adult athlete who owns the profile accepts, declines or leaves a roster.
     */
    public function respond(User $user, OrganizationRosterEntry $entry): bool
    {
        return $entry->athleteProfile->owner_id === $user->id;
    }
}
