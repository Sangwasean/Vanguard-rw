<?php

namespace Database\Factories;

use App\Enums\Role;
use App\Models\Event;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Event>
 */
class EventFactory extends Factory
{
    public function definition(): array
    {
        $startsAt = now()->addDays(14)->setTime(9, 0);

        return [
            'organizer_id' => User::factory()->withRole(Role::EventOrganizer),
            'type' => 'TRYOUT',
            'visibility' => 'PUBLIC',
            'sport' => 'SOCCER',
            'title' => 'Kigali open tryout',
            'description' => fake()->paragraph(),
            'starts_at' => $startsAt,
            'ends_at' => $startsAt->copy()->addHours(4),
            'registration_deadline' => null,
            'fee_rwf' => 0,
            'capacity' => 30,
            'min_age' => 12,
            'max_age' => 18,
            'gender' => null,
            'host_name' => 'Remera Football Academy',
            'province' => 'City of Kigali',
            'district' => 'Gasabo',
            'sector' => 'Remera',
            'venue_name' => 'Kimironko pitch',
            'lat' => -1.95,
            'lng' => 30.11,
            'published_at' => now(),
        ];
    }

    public function past(): static
    {
        return $this->state(fn () => [
            'starts_at' => now()->subDays(3),
            'ends_at' => now()->subDays(3)->addHours(4),
        ]);
    }

    /**
     * Running right now, so check-in is open.
     */
    public function underway(): static
    {
        return $this->state(fn () => [
            'starts_at' => now()->subHour(),
            'ends_at' => now()->addHours(3),
        ]);
    }

    public function cancelled(): static
    {
        return $this->state(fn () => ['cancelled_at' => now()]);
    }

    public function capacity(int $capacity): static
    {
        return $this->state(fn () => ['capacity' => $capacity]);
    }
}
