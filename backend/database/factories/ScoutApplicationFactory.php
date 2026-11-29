<?php

namespace Database\Factories;

use App\Enums\ScoutApplicationStatus;
use App\Models\ScoutApplication;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ScoutApplication>
 */
class ScoutApplicationFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory()->scout(),
            'organisation' => 'Remera Football Academy',
            'scout_role' => 'COACH',
            'phone' => '+250788123456',
            'reference' => 'FERWAFA-2026-114',
            'reason' => 'I coach the under-17 squad and recruit players for the academy.',
            'status' => ScoutApplicationStatus::Pending,
        ];
    }

    public function approved(): static
    {
        return $this->state(fn () => [
            'status' => ScoutApplicationStatus::Approved,
            'reviewed_at' => now(),
        ]);
    }

    public function rejected(string $reason = 'We could not confirm your club.'): static
    {
        return $this->state(fn () => [
            'status' => ScoutApplicationStatus::Rejected,
            'rejection_reason' => $reason,
            'reviewed_at' => now(),
        ]);
    }
}
