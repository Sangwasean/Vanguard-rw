<?php

namespace Database\Factories;

use App\Models\AthleteMilestone;
use App\Models\AthleteProfile;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AthleteMilestone>
 */
class AthleteMilestoneFactory extends Factory
{
    public function definition(): array
    {
        return [
            'athlete_profile_id' => AthleteProfile::factory(),
            'title' => fake()->sentence(4),
            'sport' => 'SOCCER',
            'achieved_on' => fake()->dateTimeBetween('-2 years', '-1 week')->format('Y-m-d'),
            'source' => null,
        ];
    }
}
