<?php

namespace App\Http\Resources\Scout;

use App\Models\AthleteProfile;
use App\Models\AthleteSport;

/**
 * The few athlete details shown on pipeline cards and scouting reports. Minors' last names are shortened, as on
 * every other athlete listing.
 */
final class AthleteSummary
{
    /** @return array<string, mixed> */
    public static function of(AthleteProfile $athlete, ?string $preferredSport = null): array
    {
        /** @var AthleteSport|null $sport */
        $sport = ($preferredSport ? $athlete->sports->firstWhere('sport', $preferredSport) : null)
            ?? $athlete->sports->firstWhere('is_primary', true) ?? $athlete->sports->first();

        return [
            'id' => (string) $athlete->id,
            'slug' => $athlete->slug,
            'firstName' => $athlete->first_name,
            'lastName' => $athlete->isMinor() ? mb_substr($athlete->last_name, 0, 1).'.' : $athlete->last_name,
            'age' => $athlete->age(),
            'district' => $athlete->district,
            'sport' => $sport?->sport,
            'position' => $sport?->position,
            'verified' => $athlete->isVerified(),
        ];
    }
}
