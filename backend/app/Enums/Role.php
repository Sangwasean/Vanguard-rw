<?php

namespace App\Enums;

/**
 * Platform roles. The values match the frontend RoleKey union and are stored in users.account_type.
 */
enum Role: string
{
    case Guardian = 'GUARDIAN';
    case Athlete = 'ATHLETE';
    case Scout = 'SCOUT';
    case OrgAdmin = 'ORG_ADMIN';
    case Registrar = 'REGISTRAR';
    case EventOrganizer = 'EVENT_ORGANIZER';
    case SuperAdmin = 'SUPER_ADMIN';

    /**
     * Roles a user may choose for themselves during onboarding. Every other role is granted by an administrator
     * (or, for registrars, by their organisation's admin).
     *
     * @return list<self>
     */
    public static function selfAssignable(): array
    {
        return [self::Guardian, self::Athlete, self::Scout];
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

    /**
     * Roles that own athlete profiles: parents and guardians for children, and adult athletes for themselves.
     *
     * @return list<self>
     */
    public static function profileOwners(): array
    {
        return [self::Guardian, self::Athlete];
    }

    public static function fromOnboardingGoal(string $goal): self
    {
        return match ($goal) {
            'discover' => self::Scout,
            'my_profile' => self::Athlete,
            default => self::Guardian,
        };
    }

    public function isSelfAssignable(): bool
    {
        return in_array($this, self::selfAssignable(), true);
    }
}
