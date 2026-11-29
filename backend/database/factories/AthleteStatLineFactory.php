<?php

namespace Database\Factories;

use App\Models\AthleteProfile;
use App\Models\AthleteStatLine;
use App\Services\Rankings\RankingService;
use App\Services\Rankings\SportStatistics;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AthleteStatLine>
 */
class AthleteStatLineFactory extends Factory
{
    public function definition(): array
    {
        return [
            'athlete_profile_id' => AthleteProfile::factory(),
            'sport' => 'SOCCER',
            'season' => RankingService::currentSeason(),
            'metrics' => ['matches' => 10, 'goals' => 5, 'assists' => 2],
        ];
    }

    /**
     * Computes the rating and qualification from the metrics, as the controller does.
     */
    public function configure(): static
    {
        return $this->afterMaking(function (AthleteStatLine $line): void {
            $line->rating = SportStatistics::rating($line->sport, $line->metrics);
            $line->qualified = SportStatistics::isQualified($line->sport, $line->metrics);
        });
    }

    /**
     * @param  array<string, int|float>  $metrics
     */
    public function metrics(string $sport, array $metrics): static
    {
        return $this->state(fn () => ['sport' => $sport, 'metrics' => $metrics]);
    }
}
