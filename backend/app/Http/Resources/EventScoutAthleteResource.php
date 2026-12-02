<?php

namespace App\Http\Resources;

use App\Models\AthleteProfile;
use App\Models\AthleteSport;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** A registration summary for hosts and approved scouts, without pass credentials or contact details. */
class EventScoutAthleteResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        /** @var AthleteProfile $athlete */
        $athlete = $this->resource;
        $lastName = $athlete->isMinor() ? mb_substr($athlete->last_name, 0, 1).'.' : $athlete->last_name;

        return [
            'slug' => $athlete->slug,
            'name' => "{$athlete->first_name} {$lastName}",
            'age' => $athlete->age(),
            'gender' => $athlete->gender,
            'district' => $athlete->district,
            'verified' => $athlete->isVerified(),
            'sports' => $athlete->sports->map(fn (AthleteSport $sport): array => [
                'sport' => $sport->sport,
                'position' => $sport->position,
                'yearsPlaying' => $sport->years_playing,
                'isPrimary' => $sport->is_primary,
            ])->all(),
        ];
    }
}
