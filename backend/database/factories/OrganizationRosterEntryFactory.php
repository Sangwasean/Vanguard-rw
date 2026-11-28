<?php

namespace Database\Factories;

use App\Enums\RosterStatus;
use App\Models\AthleteProfile;
use App\Models\Organization;
use App\Models\OrganizationRosterEntry;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<OrganizationRosterEntry>
 */
class OrganizationRosterEntryFactory extends Factory
{
    public function definition(): array
    {
        return [
            'organization_id' => Organization::factory(),
            'athlete_profile_id' => AthleteProfile::factory(),
            'status' => RosterStatus::Pending,
        ];
    }

    public function confirmed(): static
    {
        return $this->state(fn () => ['status' => RosterStatus::Confirmed, 'responded_at' => now()]);
    }

    public function withStatus(RosterStatus $status): static
    {
        return $this->state(fn () => ['status' => $status]);
    }
}
