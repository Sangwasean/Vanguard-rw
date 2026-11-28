<?php

namespace Database\Factories;

use App\Enums\ContactRequestStatus;
use App\Enums\Role;
use App\Models\AthleteProfile;
use App\Models\ContactRequest;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ContactRequest>
 */
class ContactRequestFactory extends Factory
{
    public function definition(): array
    {
        return [
            'athlete_profile_id' => AthleteProfile::factory(),
            'requester_id' => User::factory()->withRole(Role::OrgAdmin),
            'guardian_id' => fn (array $attributes) => AthleteProfile::find($attributes['athlete_profile_id'])->owner_id,
            'message' => fake()->sentence(12),
            'status' => ContactRequestStatus::Pending,
        ];
    }

    public function denied(?string $decidedAt = null): static
    {
        return $this->state(fn () => [
            'status' => ContactRequestStatus::Denied,
            'decided_at' => $decidedAt ?? now(),
        ]);
    }

    public function withTrialInvite(): static
    {
        return $this->state(fn () => [
            'trial_event_title' => 'Kigali U-17 open tryout',
            'trial_starts_at' => now()->addWeeks(2)->setTime(8, 0),
            'trial_venue' => 'Remera Community Pitch',
        ]);
    }
}
