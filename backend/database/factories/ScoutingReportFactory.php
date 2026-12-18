<?php

namespace Database\Factories;

use App\Enums\ScoutingRecommendation;
use App\Models\AthleteProfile;
use App\Models\ScoutingReport;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ScoutingReport>
 */
class ScoutingReportFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory()->approvedScout(),
            'athlete_profile_id' => AthleteProfile::factory(),
            'sport' => 'SOCCER',
            'position' => 'CM',
            'observed_on' => now()->subDays(3)->toDateString(),
            'ratings' => ['passing' => 8, 'tactical_awareness' => 9, 'teamwork' => 8],
            'strengths' => 'Reads the game early and keeps the ball moving.',
            'weaknesses' => 'Needs to shoot more from distance.',
            'summary' => 'Composed central midfielder who controlled the tempo of the match.',
            'recommendation' => ScoutingRecommendation::Monitor,
        ];
    }
}
