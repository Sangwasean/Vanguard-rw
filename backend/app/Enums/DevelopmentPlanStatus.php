<?php

namespace App\Enums;

enum DevelopmentPlanStatus: string
{
    case Active = 'ACTIVE';
    case Completed = 'COMPLETED';
    case Archived = 'ARCHIVED';
}
