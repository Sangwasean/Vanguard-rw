<?php

namespace App\Enums;

/**
 * A scout's conclusion at the end of a scouting report.
 */
enum ScoutingRecommendation: string
{
    case Sign = 'SIGN';
    case Trial = 'TRIAL';
    case Monitor = 'MONITOR';
    case NotSuitable = 'NOT_SUITABLE';
}
