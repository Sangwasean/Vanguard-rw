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

    public function createMatch(User $user): bool
    {
        return $user->hasVerifiedEmail() && $user->hasRole(Role::Registrar);
    }

    /**
     * Update, cancel and run check-in: the event's own organiser, or a platform admin.
     */
    public function manage(User $user, Event $event): bool
    {
        if ($user->hasRole(Role::SuperAdmin)) {
            return true;
        }

        if ($event->type === 'MATCH'
            && $user->hasRole(Role::Registrar)
            && ($event->isOrganizedBy($user) || $event->assignedRegistrars()->whereKey($user->id)->exists())) {
            return true;
        }

        if (! $event->isOrganizedBy($user)) {
            return false;
        }

        return $event->type === 'MATCH'
            ? $user->hasRole(Role::Registrar)
            : $user->hasRole(...self::HOST_ROLES);
    }

    /**
     * Parents, guardians and adult athletes register their own athlete profiles.
     */
    public function register(User $user, Event $event): bool
    {
        return $event->type !== 'MATCH' && $user->hasVerifiedEmail() && $user->ownsAthleteProfiles();
    }

    /** Only approved scouts can view the limited athlete list for a public event. */
    public function viewRegisteredAthletes(User $user, Event $event): bool
    {
        return $user->hasRole(Role::Scout)
            && $user->canViewTalent()
            && $event->isPublished()
            && $event->visibility === 'PUBLIC'
            && ! $event->isCancelled();
    }

    public function viewHostRegistrations(User $user, Event $event): bool
    {
        return $this->manage($user, $event)
            || ($user->hasRole(Role::OrgAdmin) && $event->organization?->isAdministeredBy($user));
    }
}
