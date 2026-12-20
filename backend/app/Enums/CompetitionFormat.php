<?php

namespace App\Enums;

enum CompetitionFormat: string
{
    case League = 'LEAGUE';
    case Tournament = 'TOURNAMENT';
    case Cup = 'CUP';

    public function label(): string
    {
        return match ($this) {
            self::League => 'League',
            self::Tournament => 'Tournament',
            self::Cup => 'Cup',
        };
    }
}
