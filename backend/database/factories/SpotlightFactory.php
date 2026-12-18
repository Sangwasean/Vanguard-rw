<?php

namespace Database\Factories;

use App\Enums\SpotlightCategory;
use App\Enums\SpotlightStatus;
use App\Models\AthleteProfile;
use App\Models\Spotlight;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Spotlight>
 */
class SpotlightFactory extends Factory
{
    public function definition(): array
    {
        return [
            'category' => SpotlightCategory::PlayerOfTheWeek,
            'athlete_profile_id' => AthleteProfile::factory(),
            'sport' => 'SOCCER',
            'period_start' => now()->subDays(6)->toDateString(),
            'period_end' => now()->toDateString(),
            'headline' => 'Player of the week',
            'reason' => 'Averaged 8.1 across 2 matches.',
            'stats' => ['games' => 2, 'averageRating' => 8.1],
            'status' => SpotlightStatus::Published,
            'published_at' => now(),
        ];
    }

    public function awaitingGuardian(): static
    {
        return $this->state(fn () => ['status' => SpotlightStatus::AwaitingGuardian, 'published_at' => null]);
    }
}
