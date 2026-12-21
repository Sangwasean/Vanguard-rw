<?php

namespace App\Enums;

/** Clips added by anyone but the family wait for the family's approval before they show on the portfolio. */
enum HighlightStatus: string
{
    case AwaitingFamily = 'AWAITING_FAMILY';
    case Published = 'PUBLISHED';
    case Rejected = 'REJECTED';
}
