<?php

namespace App\Http\Resources;

use App\Models\EventRegistration;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A guardian's own pass, including the QR token so it can be shown offline at the gate.
 *
 * @mixin EventRegistration
 */
class EventPassResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $event = $this->event;
        $athlete = $this->athleteProfile;

        return [
            'id' => (string) $this->id,
            'eventId' => (string) $event->id,
            'eventTitle' => $event->title,
            'startsAt' => $event->starts_at->toIso8601String(),
            'endsAt' => $event->ends_at->toIso8601String(),
            'venue' => $event->venue_name,
            'district' => $event->district,
            'eventCancelled' => $event->isCancelled(),
            'athleteSlug' => $athlete->slug,
            'athleteName' => "{$athlete->first_name} {$athlete->last_name}",
            'token' => $this->pass_token,
            'code' => $this->pass_code,
            'checkedInAt' => $this->checked_in_at?->toIso8601String(),
        ];
    }
}
