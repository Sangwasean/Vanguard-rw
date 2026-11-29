<?php

namespace Database\Factories;

use App\Models\Conversation;
use App\Models\Message;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Message>
 */
class MessageFactory extends Factory
{
    public function definition(): array
    {
        return [
            'conversation_id' => Conversation::factory(),
            'sender_id' => fn (array $attributes) => Conversation::find($attributes['conversation_id'])->requester_id,
            'body' => fake()->sentence(),
        ];
    }

    public function trialInvite(): static
    {
        return $this->state(fn () => [
            'body' => null,
            'trial_event_title' => 'Kigali U-17 open tryout',
            'trial_starts_at' => now()->addWeeks(2)->setTime(8, 0),
            'trial_venue' => 'Remera Community Pitch',
        ]);
    }
}
