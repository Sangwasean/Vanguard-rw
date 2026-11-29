<?php

namespace App\Http\Resources;

use App\Models\EventRegistration;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One row of an organiser's gate list, in the shape of the frontend check-in `Attendee`.
 *
 * Tokens are included so the gate phone can match scans while offline. Minors show a last initial only,
 * and no date of birth is ever sent.
 *
 * @mixin EventRegistration
 */
class EventAttendeeResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $athlete = $this->athleteProfile;
        $lastName = $athlete->isMinor() ? mb_substr($athlete->last_name, 0, 1).'.' : $athlete->last_name;

        return [
            'id' => (string) $this->id,
            'athleteId' => (string) $athlete->id,
            'name' => "{$athlete->first_name} {$lastName}",
            'age' => $this->athleteAgeAtEvent(),
            'verified' => $athlete->isVerified(),
            'token' => $this->pass_token,
            'code' => $this->pass_code,
            'checkedInAt' => $this->checked_in_at?->toIso8601String(),
            'checkInMethod' => $this->check_in_method,
        ];
    }
}
