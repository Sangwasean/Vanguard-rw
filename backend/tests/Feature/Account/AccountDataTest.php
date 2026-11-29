<?php

use App\Enums\Role;
use App\Models\AthleteProfile;
use App\Models\AthleteVerification;
use App\Models\EventRegistration;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

describe('data export', function () {
    it('returns the user’s own data without secrets', function () {
        $athlete = AthleteProfile::factory()->playing('SOCCER', 'ST')->create(['first_name' => 'Aline']);
        $guardian = $athlete->owner;
        $registration = EventRegistration::factory()->create(['athlete_profile_id' => $athlete->id]);

        $response = $this->withToken(bearerFor($guardian))
            ->getJson('/api/v1/me/export')
            ->assertOk()
            ->assertHeader('Content-Disposition', 'attachment; filename="vanguard-my-data.json"')
            ->assertJsonPath('account.email', $guardian->email)
            ->assertJsonPath('athleteProfiles.0.firstName', 'Aline')
            ->assertJsonPath('athleteProfiles.0.sports.0.sport', 'SOCCER')
            ->assertJsonPath('eventRegistrations.0.passCode', $registration->pass_code);

        $raw = $response->getContent();

        expect($raw)->not->toContain($guardian->password)
            ->and($raw)->not->toContain('pass_token')
            ->and($raw)->not->toContain('document_path')
            ->and($response->json('account'))->not->toHaveKey('password');
    });

    it('does not include other people’s athletes', function () {
        AthleteProfile::factory()->create(['first_name' => 'Someone']);
        $user = User::factory()->guardian()->create();

        $this->withToken(bearerFor($user))
            ->getJson('/api/v1/me/export')
            ->assertOk()
            ->assertJsonCount(0, 'athleteProfiles');
    });
});

describe('account deletion', function () {
    it('needs the right password', function () {
        $user = User::factory()->guardian()->create();

        $this->withToken(bearerFor($user))
            ->deleteJson('/api/v1/me', ['password' => 'wrong'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['password']);

        expect($user->fresh())->not->toBeNull();
    });

    it('deletes the account, its athletes, stored ID documents and sessions', function () {
        Storage::fake(AthleteVerification::DISK);
        $athlete = AthleteProfile::factory()->create();
        $guardian = $athlete->owner;
        $verification = AthleteVerification::factory()->withStoredDocument()->create(['athlete_profile_id' => $athlete->id]);
        $path = $verification->document_path;
        DB::table('athlete_drafts')->insert(['user_id' => $guardian->id, 'profile' => '{}']);
        $token = bearerFor($guardian);

        $this->withToken($token)
            ->deleteJson('/api/v1/me', ['password' => 'password'])
            ->assertNoContent();

        expect(User::find($guardian->id))->toBeNull()
            ->and(AthleteProfile::count())->toBe(0)
            ->and(DB::table('personal_access_tokens')->count())->toBe(0)
            ->and(DB::table('athlete_drafts')->count())->toBe(0);
        Storage::disk(AthleteVerification::DISK)->assertMissing($path);
    });

    it('keeps the last platform admin', function () {
        $admin = User::factory()->withRole(Role::SuperAdmin)->create();

        $this->withToken(bearerFor($admin))
            ->deleteJson('/api/v1/me', ['password' => 'password'])
            ->assertStatus(422);

        expect($admin->fresh())->not->toBeNull();
    });
});
