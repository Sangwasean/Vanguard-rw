<?php

namespace Database\Factories;

use App\Enums\ContactTopic;
use App\Models\ContactMessage;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ContactMessage>
 */
class ContactMessageFactory extends Factory
{
    public function definition(): array
    {
        return [
            'reference' => ContactMessage::newReference(),
            'topic' => fake()->randomElement(ContactTopic::cases()),
            'name' => fake()->name(),
            'email' => fake()->safeEmail(),
            'phone' => null,
            'organization' => null,
            'message' => fake()->paragraph(),
        ];
    }
}
