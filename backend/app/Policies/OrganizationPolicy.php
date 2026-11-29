<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\Organization;
use App\Models\User;

class OrganizationPolicy
{
    /**
     * Only platform administrators create organizations and appoint their administrators.
     */
    public function create(User $user): bool
    {
        return $user->hasRole(Role::SuperAdmin);
    }

    /**
     * Edit details, manage the roster and post announcements.
     */
    public function manage(User $user, Organization $organization): bool
    {
        return $user->hasRole(Role::SuperAdmin)
            || ($user->hasRole(Role::OrgAdmin) && $organization->isAdministeredBy($user));
    }
}
