<?php

namespace Database\Factories;

use App\Enums\ContactRequestStatus;
use App\Models\ContactRequest;
use App\Models\Conversation;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Conversation>
 */
class ConversationFactory extends Factory
{
    public function definition(): array
    {
        return [
            'contact_request_id' => ContactRequest::factory()->state([
                'status' => ContactRequestStatus::Approved,
                'decided_at' => now(),
            ]),
            'athlete_profile_id' => fn (array $attributes) => ContactRequest::find($attributes['contact_request_id'])->athlete_profile_id,
            'requester_id' => fn (array $attributes) => ContactRequest::find($attributes['contact_request_id'])->requester_id,
            'guardian_id' => fn (array $attributes) => ContactRequest::find($attributes['contact_request_id'])->guardian_id,
        ];
    }

    public function closed(): static
    {
        return $this->state(fn () => ['closed_at' => now()]);
    }
}
