<?php

namespace Database\Factories;

use App\Enums\OrganizationType;
use App\Enums\Role;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Organization>
 */
class OrganizationFactory extends Factory
{
    public function definition(): array
    {
        $name = fake()->unique()->city().' Football Academy';

        return [
            'slug' => Str::slug($name).'-'.Str::lower(Str::random(4)),
            'name' => $name,
            'type' => OrganizationType::Academy,
            'sports' => ['SOCCER'],
            'province' => 'City of Kigali',
            'district' => 'Gasabo',
            'sector' => 'Gisozi',
            'founded' => 2015,
            'description' => fake()->sentence(12),
            'age_groups' => ['U14', 'U16'],
            'schedule' => 'Mon, Wed, Fri 15:30 to 17:30',
            'facilities' => 'Grass pitch',
        ];
    }

    public function federation(): static
    {
        return $this->state(fn () => ['type' => OrganizationType::Federation]);
    }

    public function verified(): static
    {
        return $this->state(fn () => ['verified_at' => now()]);
    }

    /**
     * Attach an organization administrator (a new ORG_ADMIN user unless one is given).
     */
    public function administeredBy(?User $admin = null): static
    {
        return $this->afterCreating(function (Organization $organization) use ($admin): void {
            $organization->admins()->attach($admin ?? User::factory()->withRole(Role::OrgAdmin)->create());
        });
    }
}
