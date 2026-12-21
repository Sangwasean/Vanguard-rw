<?php

namespace Database\Factories;

use App\Enums\HighlightStatus;
use App\Models\AthleteProfile;
use App\Models\PlayerHighlight;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<PlayerHighlight>
 */
class PlayerHighlightFactory extends Factory
{
    public function definition(): array
    {
        return [
            'athlete_profile_id' => AthleteProfile::factory(),
            'sport' => 'SOCCER',
            'title' => 'Solo goal against APR',
            'provider' => PlayerHighlight::YOUTUBE,
            'video_id' => 'dQw4w9WgXcQ',
            'status' => HighlightStatus::Published,
        ];
    }

    public function awaitingFamily(): static
    {
        return $this->state(fn () => ['status' => HighlightStatus::AwaitingFamily]);
    }
}
