<?php

namespace Database\Factories;

use App\Models\AthleteProfile;
use App\Models\AthleteSport;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AthleteSport>
 */
class AthleteSportFactory extends Factory
{
    public function definition(): array
    {
        return [
            'athlete_profile_id' => AthleteProfile::factory(),
            'sport' => 'SOCCER',
            'is_primary' => true,
            'position' => 'ST',
            'dominant_side' => 'RIGHT',
            'years_playing' => fake()->numberBetween(1, 8),
            'style' => null,
        ];
    }
}
