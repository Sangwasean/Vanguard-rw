<?php

namespace App\Enums;

enum DevelopmentGoalStatus: string
{
    case Open = 'OPEN';
    case Achieved = 'ACHIEVED';
    case Missed = 'MISSED';
}
