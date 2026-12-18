<?php

namespace App\Enums;

/** A minor is only featured after their guardian approves; adults are featured straight away. */
enum SpotlightStatus: string
{
    case AwaitingGuardian = 'AWAITING_GUARDIAN';
    case Published = 'PUBLISHED';
    case Declined = 'DECLINED';
    case Withdrawn = 'WITHDRAWN';
}
