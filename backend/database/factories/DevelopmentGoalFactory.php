<?php

namespace Database\Factories;

use App\Models\DevelopmentGoal;
use App\Models\DevelopmentPlan;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<DevelopmentGoal>
 */
class DevelopmentGoalFactory extends Factory
{
    public function definition(): array
    {
        return [
            'development_plan_id' => DevelopmentPlan::factory(),
            'title' => 'Score more often',
            'stat_key' => 'goals',
            'target_value' => 1,
        ];
    }
}
