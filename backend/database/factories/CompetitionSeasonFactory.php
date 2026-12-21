<?php

namespace Database\Factories;

use App\Models\Competition;
use App\Models\CompetitionSeason;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<CompetitionSeason>
 */
class CompetitionSeasonFactory extends Factory
{
    public function definition(): array
    {
        return [
            'competition_id' => Competition::factory(),
            'name' => '2026/27',
            'starts_on' => now()->subMonths(2)->toDateString(),
            'ends_on' => now()->addMonths(4)->toDateString(),
        ];
    }
}
