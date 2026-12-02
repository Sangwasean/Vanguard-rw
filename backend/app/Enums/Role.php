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
    case Coach = 'COACH';
    case OrgAdmin = 'ORG_ADMIN';
    case Registrar = 'REGISTRAR';
    case EventOrganizer = 'EVENT_ORGANIZER';
    case SuperAdmin = 'SUPER_ADMIN';

    /**
     * Roles a user may choose for themselves during onboarding. Registrars only gain organization access after
     * appointment, organisation admins manage profiles they create, and coaches gain access once a club adds them.
     *
     * @return list<self>
     */
    public static function selfAssignable(): array
    {
        return [self::Guardian, self::Athlete, self::Scout, self::Coach, self::OrgAdmin, self::Registrar];
    }

    /**
     * Roles allowed to search for athletes and open published athlete portfolios. Scouts must also be approved and
     * coaches must belong to an organisation's staff (see User::canViewTalent).
     *
     * @return list<self>
     */
    public static function talentViewers(): array
    {
        return [self::Scout, self::Coach, self::OrgAdmin, self::SuperAdmin];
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
            'coach' => self::Coach,
            'create_club_academy', 'create_organization' => self::OrgAdmin,
            'registrar' => self::Registrar,
            'my_profile' => self::Athlete,
            default => self::Guardian,
        };
    }

    public function isSelfAssignable(): bool
    {
        return in_array($this, self::selfAssignable(), true);
    }
}
