<?php

namespace Database\Factories;

use App\Models\AthleteCoachNote;
use App\Models\AthleteProfile;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AthleteCoachNote>
 */
class AthleteCoachNoteFactory extends Factory
{
    public function definition(): array
    {
        return [
            'athlete_profile_id' => AthleteProfile::factory(),
            'organization_id' => Organization::factory(),
            'author_id' => User::factory()->coach(),
            'body' => fake()->sentence(14),
        ];
    }
}
