<?php

namespace Database\Factories;

use App\Models\CoachProfile;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<CoachProfile>
 */
class CoachProfileFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory()->coach(),
            'bio' => fake()->sentence(16),
            'sports' => ['SOCCER'],
            'years_experience' => fake()->numberBetween(1, 20),
            'qualifications' => 'CAF C licence',
        ];
    }
}
