<?php

namespace App\Enums;

/**
 * Where an athlete stands on an organization's roster. Only confirmed entries are ever shown publicly.
 */
enum RosterStatus: string
{
    case Pending = 'PENDING';
    case Confirmed = 'CONFIRMED';
    case Declined = 'DECLINED';
    case Removed = 'REMOVED';
}
