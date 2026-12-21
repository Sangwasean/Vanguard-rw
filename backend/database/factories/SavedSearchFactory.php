<?php

namespace Database\Factories;

use App\Models\SavedSearch;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<SavedSearch>
 */
class SavedSearchFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory()->approvedScout(),
            'name' => 'U17 midfielders in Kigali',
            'filters' => ['sport' => 'SOCCER', 'positions' => ['CM']],
            'alerts' => true,
        ];
    }
}
