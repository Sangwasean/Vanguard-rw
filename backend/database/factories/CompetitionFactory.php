<?php

namespace Database\Factories;

use App\Enums\CompetitionFormat;
use App\Models\Competition;
use App\Models\Organization;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Competition>
 */
class CompetitionFactory extends Factory
{
    public function definition(): array
    {
        $name = 'Kigali U17 League '.fake()->unique()->numberBetween(1, 9999);

        return [
            'slug' => Str::slug($name),
            'name' => $name,
            'sport' => 'SOCCER',
            'format' => CompetitionFormat::League,
            'age_group' => 'U17',
            'organization_id' => Organization::factory(),
        ];
    }
}
