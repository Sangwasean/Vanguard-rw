<?php

namespace Database\Factories;

use App\Enums\RecruitmentStage;
use App\Models\AthleteProfile;
use App\Models\RecruitmentCase;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<RecruitmentCase>
 */
class RecruitmentCaseFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory()->approvedScout(),
            'athlete_profile_id' => AthleteProfile::factory(),
            'stage' => RecruitmentStage::Discovered,
            'notes' => null,
            'stage_changed_at' => now(),
        ];
    }

    public function at(RecruitmentStage $stage): static
    {
        return $this->state(fn (): array => ['stage' => $stage]);
    }

    public function followUpOn(string $date, string $note = 'Watch the next match'): static
    {
        return $this->state(fn (): array => ['follow_up_on' => $date, 'follow_up_note' => $note]);
    }
}
