<?php

namespace Database\Factories;

use App\Models\AthleteProfile;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Services\Events\EventRegistrationService;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<EventRegistration>
 */
class EventRegistrationFactory extends Factory
{
    public function definition(): array
    {
        return [
            'event_id' => Event::factory(),
            'athlete_profile_id' => AthleteProfile::factory(),
            'registered_by' => fn (array $attributes) => AthleteProfile::find($attributes['athlete_profile_id'])->owner_id,
            'pass_code' => Str::upper(Str::random(6)),
        ];
    }

    public function configure(): static
    {
        return $this->afterMaking(function (EventRegistration $registration): void {
            if ($registration->pass_token === null) {
                $token = EventRegistrationService::makeToken($registration->event_id);
                $registration->pass_token = $token;
                $registration->pass_token_hash = EventRegistration::hashToken($token);
            }
        });
    }

    public function checkedIn(): static
    {
        return $this->state(fn () => ['checked_in_at' => now(), 'check_in_method' => 'scan']);
    }
}
