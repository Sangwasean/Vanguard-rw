<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\Organization;
use App\Models\User;

class OrganizationPolicy
{
    /**
     * Platform administrators create organisations for others; verified organisation admins may create a profile they manage.
     */
    public function create(User $user): bool
    {
        return $user->hasRole(Role::SuperAdmin)
            || ($user->hasVerifiedEmail() && $user->hasRole(Role::OrgAdmin));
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
