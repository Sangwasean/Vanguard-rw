<?php

namespace Database\Factories;

use App\Enums\CoachJoinRequestStatus;
use App\Models\CoachJoinRequest;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<CoachJoinRequest>
 */
class CoachJoinRequestFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'organization_id' => Organization::factory(),
            'user_id' => User::factory()->coach(),
            'message' => fake()->optional()->sentence(),
            'status' => CoachJoinRequestStatus::Pending,
        ];
    }

    public function declined(?\DateTimeInterface $at = null): static
    {
        return $this->state(fn (): array => [
            'status' => CoachJoinRequestStatus::Declined,
            'responded_at' => $at ?? now(),
        ]);
    }
}
