<?php

namespace Database\Factories;

use App\Models\AthleteProfile;
use App\Models\DevelopmentPlan;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<DevelopmentPlan>
 */
class DevelopmentPlanFactory extends Factory
{
    public function definition(): array
    {
        return [
            'athlete_profile_id' => AthleteProfile::factory(),
            'organization_id' => Organization::factory(),
            'author_id' => User::factory()->coach(),
            'sport' => 'SOCCER',
            'title' => 'Become a more complete midfielder',
            'focus' => 'Weaker foot and end product.',
            'starts_on' => now()->subMonth()->toDateString(),
            'ends_on' => now()->addMonths(2)->toDateString(),
        ];
    }
}
