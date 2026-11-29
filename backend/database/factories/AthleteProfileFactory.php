<?php

namespace Database\Factories;

use App\Models\AthleteProfile;
use App\Models\AthleteSport;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/**
 * @extends Factory<AthleteProfile>
 */
class AthleteProfileFactory extends Factory
{
    public function definition(): array
    {
        $firstName = fake()->firstName();
        $lastName = fake()->lastName();

        return [
            'owner_id' => User::factory()->guardian(),
            'slug' => Str::slug("{$firstName} {$lastName}").'-'.Str::lower(Str::random(6)),
            'first_name' => $firstName,
            'last_name' => $lastName,
            'date_of_birth' => $this->dateOfBirthForAge(16),
            'gender' => fake()->randomElement(['MALE', 'FEMALE']),
            'province' => 'City of Kigali',
            'district' => 'Gasabo',
            'sector' => 'Gisozi',
            'cell' => null,
            'village' => null,
            'bio' => fake()->sentence(),
            'guardian_relationship' => 'parent',
            'published_at' => now(),
            'owner_confirmed_at' => now(),
        ];
    }

    public function aged(int $age): static
    {
        return $this->state(fn () => [
            'date_of_birth' => $this->dateOfBirthForAge($age),
            'guardian_relationship' => $age < 18 ? 'parent' : null,
        ]);
    }

    public function unpublished(): static
    {
        return $this->state(fn () => ['published_at' => null]);
    }

    public function verified(): static
    {
        return $this->state(fn () => ['verified_at' => now()]);
    }

    public function playing(string $sport, ?string $position = null): static
    {
        return $this->has(AthleteSport::factory()->state([
            'sport' => $sport,
            'position' => $position,
            'is_primary' => true,
        ]), 'sports');
    }

    /**
     * A birthday safely inside the requested age, so tests never straddle a birthday.
     */
    private function dateOfBirthForAge(int $age): string
    {
        return Carbon::today(AthleteProfile::TIMEZONE)->subYears($age)->subMonths(3)->toDateString();
    }
}
