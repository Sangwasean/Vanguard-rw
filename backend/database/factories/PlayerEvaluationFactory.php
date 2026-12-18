<?php

namespace Database\Factories;

use App\Models\AthleteProfile;
use App\Models\Organization;
use App\Models\PlayerEvaluation;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<PlayerEvaluation>
 */
class PlayerEvaluationFactory extends Factory
{
    public function definition(): array
    {
        $ratings = [
            'technique' => ['score' => 7, 'evidence' => 'Clean first touch under pressure in training.'],
            'passing' => ['score' => 6, 'evidence' => 'Completed most short passes in the last match.'],
            'teamwork' => ['score' => 8, 'evidence' => 'Organises the midfield and talks constantly.'],
        ];

        return [
            'athlete_profile_id' => AthleteProfile::factory(),
            'organization_id' => Organization::factory(),
            'author_id' => User::factory()->coach(),
            'sport' => 'SOCCER',
            'position' => 'CM',
            'evaluated_on' => now()->subWeek()->toDateString(),
            'ratings' => $ratings,
            'overall' => PlayerEvaluation::overallOf($ratings),
            'summary' => 'Steady progress this term, needs more end product.',
            'shared_with_scouts' => false,
        ];
    }

    public function sharedWithScouts(): static
    {
        return $this->state(fn () => ['shared_with_scouts' => true]);
    }

    /**
     * @param  array<string, int>  $scores
     */
    public function scores(array $scores): static
    {
        $ratings = array_map(fn (int $score): array => ['score' => $score, 'evidence' => 'Seen in training.'], $scores);

        return $this->state(fn () => ['ratings' => $ratings, 'overall' => PlayerEvaluation::overallOf($ratings)]);
    }
}
