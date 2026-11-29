<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\Event;
use App\Models\User;

class EventPolicy
{
    /**
     * Roles that may host events: event organisers, academies and clubs, and platform admins.
     *
     * @var list<Role>
     */
    private const HOST_ROLES = [Role::EventOrganizer, Role::OrgAdmin, Role::SuperAdmin];

    public function create(User $user): bool
    {
        return $user->hasVerifiedEmail() && $user->hasRole(...self::HOST_ROLES);
    }

    /**
     * Update, cancel and run check-in: the event's own organiser, or a platform admin.
     */
    public function manage(User $user, Event $event): bool
    {
        return $user->hasRole(Role::SuperAdmin)
            || ($event->isOrganizedBy($user) && $user->hasRole(...self::HOST_ROLES));
    }

    /**
     * Parents, guardians and adult athletes register their own athlete profiles.
     */
    public function register(User $user, Event $event): bool
    {
        return $user->hasVerifiedEmail() && $user->hasRole(Role::Guardian);
    }
}
