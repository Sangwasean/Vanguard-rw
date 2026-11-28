<?php

namespace App\Enums;

/**
 * Kinds of organization. The values match the frontend OrgType union.
 */
enum OrganizationType: string
{
    case Academy = 'ACADEMY';
    case Club = 'CLUB';
    case Federation = 'FEDERATION';
    case School = 'SCHOOL';

    /**
     * Federations coordinate competitions and do not keep athlete rosters.
     */
    public function keepsRoster(): bool
    {
        return $this !== self::Federation;
    }
}
