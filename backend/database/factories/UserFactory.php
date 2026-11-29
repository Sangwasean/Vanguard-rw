<?php

namespace Database\Factories;

use App\Enums\Role;
use App\Models\ScoutApplication;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    protected static ?string $password;

    public function definition(): array
    {
        return [
            'email' => fake()->unique()->safeEmail(),
            'email_verified_at' => now(),
            'password' => static::$password ??= Hash::make('password'),
        ];
    }

    public function withRole(Role $role): static
    {
        return $this->state(fn () => [
            'account_type' => $role,
            'is_onboarded' => true,
        ]);
    }

    public function guardian(): static
    {
        return $this->withRole(Role::Guardian);
    }

    public function scout(): static
    {
        return $this->withRole(Role::Scout);
    }

    /**
     * A scout an administrator has vetted, so they can search athletes.
     */
    public function approvedScout(): static
    {
        return $this->scout()->has(ScoutApplication::factory()->approved(), 'scoutApplication');
    }

    public function coach(): static
    {
        return $this->withRole(Role::Coach);
    }

    public function unverified(): static
    {
        return $this->state(fn () => ['email_verified_at' => null]);
    }

    public function withVerificationToken(string $token, int $minutes = 60): static
    {
        return $this->state(fn () => [
            'email_verification_token_hash' => hash('sha256', $token),
            'email_verification_token_expires_at' => now()->addMinutes($minutes),
        ]);
    }
}
