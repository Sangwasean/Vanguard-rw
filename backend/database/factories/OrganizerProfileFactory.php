<?php

namespace Database\Factories;

use App\Enums\Role;
use App\Models\OrganizerProfile;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<OrganizerProfile>
 */
class OrganizerProfileFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory()->withRole(Role::EventOrganizer),
            'organisation' => 'Lake Kivu Youth Sports Association',
            'bio' => fake()->sentence(16),
            'sports' => ['SOCCER'],
            'districts' => ['Gasabo'],
        ];
    }
}
