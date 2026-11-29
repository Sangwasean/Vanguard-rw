<?php

namespace Database\Factories;

use App\Models\Organization;
use App\Models\OrganizationAnnouncement;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<OrganizationAnnouncement>
 */
class OrganizationAnnouncementFactory extends Factory
{
    public function definition(): array
    {
        return [
            'organization_id' => Organization::factory(),
            'body' => fake()->sentence(10),
        ];
    }
}
