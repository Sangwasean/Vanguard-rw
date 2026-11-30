<?php

namespace App\Enums;

/**
 * Where a coach's request to join a club's staff stands.
 */
enum CoachJoinRequestStatus: string
{
    case Pending = 'PENDING';
    case Accepted = 'ACCEPTED';
    case Declined = 'DECLINED';
}
