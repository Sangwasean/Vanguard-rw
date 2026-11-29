<?php

use App\Enums\Role;
use App\Models\AthleteProfile;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\User;
use Database\Seeders\DemoDataSeeder;

it('refuses to seed demo data outside the local environment', function () {
    expect(fn () => $this->seed(DemoDataSeeder::class))->toThrow(RuntimeException::class);

    expect(User::count())->toBe(0);
});

it('seeds working demo accounts and data locally', function () {
    app()->detectEnvironment(fn () => 'local');

    $this->seed(DemoDataSeeder::class);

    expect(User::where('email', 'admin@vanguard.test')->first()->account_type)->toBe(Role::SuperAdmin)
        ->and(User::where('email', 'scout@vanguard.test')->first()->canViewTalent())->toBeTrue()
        ->and(User::where('email', 'pending.scout@vanguard.test')->first()->canViewTalent())->toBeFalse()
        ->and(AthleteProfile::published()->count())->toBe(58)
        ->and(Organization::where('slug', 'remera-football-academy')->first()->admins()->count())->toBe(1)
        ->and(Event::count())->toBe(3)
        ->and(EventRegistration::count())->toBe(1)
        ->and(User::where('email', 'athlete@vanguard.test')->first()->athleteProfiles()->count())->toBe(1)
        ->and(User::where('email', 'registrar@vanguard.test')->first()->registrarOrganizations()->count())->toBe(1)
        ->and(User::where('email', 'coach@vanguard.test')->first()->canViewTalent())->toBeTrue()
        ->and(User::where('email', 'newcoach@vanguard.test')->first()->canViewTalent())->toBeFalse()
        ->and(User::where('email', 'scout@vanguard.test')->first()->scoutApplication->districts)->toContain('Gasabo')
        ->and(AthleteProfile::whereNull('owner_confirmed_at')->where('owner_email', 'guardian2@vanguard.test')->count())->toBe(1);

    $this->postJson('/api/v1/auth/login', [
        'email' => 'scout@vanguard.test',
        'password' => DemoDataSeeder::DEMO_PASSWORD,
    ])->assertOk();

    $this->seed(DemoDataSeeder::class);
    expect(User::count())->toBe(13);
});
