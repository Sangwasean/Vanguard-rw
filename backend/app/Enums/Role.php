<?php

namespace App\Enums;

/**
 * Platform roles. The values match the frontend RoleKey union and are stored in users.account_type.
 */
enum Role: string
{
    case Guardian = 'GUARDIAN';
    case Scout = 'SCOUT';
    case OrgAdmin = 'ORG_ADMIN';
    case EventOrganizer = 'EVENT_ORGANIZER';
    case SuperAdmin = 'SUPER_ADMIN';

    /**
     * Roles a user may choose for themselves during onboarding. Every other role is granted by an administrator.
     *
     * @return list<self>
     */
    public static function selfAssignable(): array
    {
        return [self::Guardian, self::Scout];
    }

    /**
     * Roles allowed to search for athletes and open published athlete portfolios.
     *
     * @return list<self>
     */
    public static function talentViewers(): array
    {
        return [self::Scout, self::OrgAdmin, self::SuperAdmin];
    }

    public static function fromOnboardingGoal(string $goal): self
    {
        return $goal === 'discover' ? self::Scout : self::Guardian;
    }

    public function isSelfAssignable(): bool
    {
        return in_array($this, self::selfAssignable(), true);
    }
}
