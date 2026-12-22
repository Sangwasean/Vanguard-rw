<?php

use App\Enums\RecruitmentStage;
use App\Models\AthleteProfile;
use App\Models\RecruitmentCase;
use App\Models\User;
use App\Notifications\PlatformNotification;
use Illuminate\Support\Facades\Notification;

describe('access', function () {
    it('is only for people who can view talent', function (string $state) {
        $user = User::factory()->{$state}()->create();

        $this->withToken(bearerFor($user))->getJson('/api/v1/me/recruitment')->assertForbidden();
    })->with(['guardian', 'scout', 'coach']);

    it('requires sign in', function () {
        $this->getJson('/api/v1/me/recruitment')->assertUnauthorized();
    });
});

describe('the pipeline', function () {
    it('shares a case with the assigned scout and revokes access when cleared', function () {
        $case = RecruitmentCase::factory()->create();
        $assignee = User::factory()->approvedScout()->create();
        $path = "/api/v1/me/recruitment/{$case->id}";
        $this->withToken(bearerFor($case->scout))->patchJson($path, ['assignee_email' => $assignee->email])->assertOk();
        resetAuth();
        $this->withToken(bearerFor($assignee))->getJson('/api/v1/me/recruitment')
            ->assertJsonPath('data.0.id', (string) $case->id)->assertJsonPath('data.0.canAssign', false);
        $this->patchJson($path, ['notes' => 'Shared observations'])->assertJsonPath('data.notes', 'Shared observations');
        $this->patchJson($path, ['assignee_email' => null])->assertNotFound();
        $this->deleteJson($path)->assertNotFound();
        resetAuth();
        $this->withToken(bearerFor($case->scout))->patchJson($path, ['assignee_email' => null])->assertOk();
        resetAuth();
        $this->withToken(bearerFor($assignee))->getJson($path)->assertNotFound();
    });

    it('adds an athlete at the discovered stage and records it', function () {
        $scout = User::factory()->approvedScout()->create();
        $athlete = AthleteProfile::factory()->playing('SOCCER', 'CM')->create(['first_name' => 'Eric']);

        $this->withToken(bearerFor($scout))
            ->postJson('/api/v1/me/recruitment', ['athlete_profile_id' => $athlete->id, 'notes' => 'Saw him at the Huye tournament.'])
            ->assertCreated()
            ->assertJsonPath('data.stage', 'DISCOVERED')
            ->assertJsonPath('data.athlete.firstName', 'Eric')
            ->assertJsonPath('data.athlete.position', 'CM')
            ->assertJsonPath('data.notes', 'Saw him at the Huye tournament.')
            ->assertJsonCount(1, 'data.history');
    });

    it('can start at a later stage', function () {
        $scout = User::factory()->approvedScout()->create();
        $athlete = AthleteProfile::factory()->create();

        $this->withToken(bearerFor($scout))
            ->postJson('/api/v1/me/recruitment', ['athlete_profile_id' => $athlete->id, 'stage' => 'SHORTLISTED'])
            ->assertCreated()
            ->assertJsonPath('data.stage', 'SHORTLISTED');
    });

    it('does not add the same athlete twice', function () {
        $case = RecruitmentCase::factory()->create();

        $this->withToken(bearerFor($case->scout))
            ->postJson('/api/v1/me/recruitment', ['athlete_profile_id' => $case->athlete_profile_id])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['athlete_profile_id' => 'already in your pipeline']);
    });

    it('does not add an unpublished athlete', function () {
        $scout = User::factory()->approvedScout()->create();
        $athlete = AthleteProfile::factory()->unpublished()->create();

        $this->withToken(bearerFor($scout))
            ->postJson('/api/v1/me/recruitment', ['athlete_profile_id' => $athlete->id])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['athlete_profile_id' => 'not available']);
    });

    it('moves an athlete through the stages and keeps the history', function () {
        $case = RecruitmentCase::factory()->create();
        $case->history()->create(['changed_by_id' => $case->user_id, 'to_stage' => RecruitmentStage::Discovered]);
        $token = bearerFor($case->scout);

        $this->withToken($token)->patchJson("/api/v1/me/recruitment/{$case->id}", ['stage' => 'OBSERVING', 'stage_note' => 'Watching the next two matches.'])
            ->assertOk()
            ->assertJsonPath('data.stage', 'OBSERVING');

        $this->withToken($token)->patchJson("/api/v1/me/recruitment/{$case->id}", ['stage' => 'TRIAL'])
            ->assertOk()
            ->assertJsonPath('data.stageLabel', 'Trial')
            ->assertJsonPath('data.history.0.to', 'TRIAL')
            ->assertJsonPath('data.history.0.from', 'OBSERVING')
            ->assertJsonPath('data.history.1.note', 'Watching the next two matches.')
            ->assertJsonCount(3, 'data.history');
    });

    it('does not record a change when the stage stays the same', function () {
        $case = RecruitmentCase::factory()->at(RecruitmentStage::Observing)->create();

        $this->withToken(bearerFor($case->scout))
            ->patchJson("/api/v1/me/recruitment/{$case->id}", ['stage' => 'OBSERVING', 'notes' => 'Strong left foot.'])
            ->assertOk()
            ->assertJsonPath('data.notes', 'Strong left foot.')
            ->assertJsonCount(0, 'data.history');
    });

    it('sets a follow-up and clears it when the process ends', function () {
        $case = RecruitmentCase::factory()->create();
        $token = bearerFor($case->scout);

        $this->withToken($token)
            ->patchJson("/api/v1/me/recruitment/{$case->id}", ['follow_up_on' => now()->addWeek()->toDateString(), 'follow_up_note' => 'Call the coach'])
            ->assertOk()
            ->assertJsonPath('data.followUpNote', 'Call the coach');

        $this->withToken($token)
            ->patchJson("/api/v1/me/recruitment/{$case->id}", ['stage' => 'SELECTED'])
            ->assertOk()
            ->assertJsonPath('data.followUpOn', null);
    });

    it('rejects a follow-up in the past', function () {
        $case = RecruitmentCase::factory()->create();

        $this->withToken(bearerFor($case->scout))
            ->patchJson("/api/v1/me/recruitment/{$case->id}", ['follow_up_on' => now()->subDay()->toDateString()])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['follow_up_on' => 'today or a later date']);
    });

    it('lists only the scout\'s own cases, filtered by stage', function () {
        $scout = User::factory()->approvedScout()->create();
        RecruitmentCase::factory()->for($scout, 'scout')->at(RecruitmentStage::Trial)->create();
        RecruitmentCase::factory()->for($scout, 'scout')->at(RecruitmentStage::Discovered)->create();
        RecruitmentCase::factory()->create();

        $this->withToken(bearerFor($scout))->getJson('/api/v1/me/recruitment')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonCount(count(RecruitmentStage::cases()), 'meta.stages');

        $this->withToken(bearerFor($scout))->getJson('/api/v1/me/recruitment?stage=TRIAL')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.stage', 'TRIAL');
    });

    it('hides another scout\'s case', function (string $method) {
        $case = RecruitmentCase::factory()->create();
        $other = User::factory()->approvedScout()->create();

        $this->withToken(bearerFor($other))->json($method, "/api/v1/me/recruitment/{$case->id}", ['stage' => 'SELECTED'])
            ->assertNotFound();
        expect($case->fresh()->stage)->toBe(RecruitmentStage::Discovered);
    })->with(['GET', 'PATCH', 'DELETE']);

    it('removes a case and its history', function () {
        $case = RecruitmentCase::factory()->create();
        $case->history()->create(['changed_by_id' => $case->user_id, 'to_stage' => RecruitmentStage::Discovered]);

        $this->withToken(bearerFor($case->scout))->deleteJson("/api/v1/me/recruitment/{$case->id}")->assertNoContent();

        $this->assertDatabaseMissing('recruitment_cases', ['id' => $case->id]);
        $this->assertDatabaseMissing('recruitment_history', ['recruitment_case_id' => $case->id]);
    });

    it('shortens a minor\'s last name', function () {
        $scout = User::factory()->approvedScout()->create();
        $athlete = AthleteProfile::factory()->aged(15)->create(['last_name' => 'Mugisha']);

        $this->withToken(bearerFor($scout))
            ->postJson('/api/v1/me/recruitment', ['athlete_profile_id' => $athlete->id])
            ->assertCreated()
            ->assertJsonPath('data.athlete.lastName', 'M.');
    });
});

describe('follow-up reminders', function () {
    it('reminds the scout once when a follow-up is due', function () {
        Notification::fake();
        $due = RecruitmentCase::factory()->followUpOn(today()->toDateString(), 'Call his coach')->create();
        $later = RecruitmentCase::factory()->followUpOn(today()->addDays(3)->toDateString())->create();

        $this->artisan('recruitment:send-follow-ups')->assertSuccessful();
        $this->artisan('recruitment:send-follow-ups')->assertSuccessful();

        Notification::assertSentToTimes($due->scout, PlatformNotification::class, 1);
        Notification::assertSentTo($due->scout, PlatformNotification::class, fn (PlatformNotification $notification): bool => $notification->toArray($due->scout)['kind'] === 'RECRUITMENT_FOLLOW_UP');
        Notification::assertNothingSentTo($later->scout);
    });

    it('reminds again after the scout picks a new date', function () {
        Notification::fake();
        $case = RecruitmentCase::factory()->followUpOn(today()->toDateString())->create();
        $this->artisan('recruitment:send-follow-ups');

        $this->withToken(bearerFor($case->scout))
            ->patchJson("/api/v1/me/recruitment/{$case->id}", ['follow_up_on' => today()->addDay()->toDateString()])
            ->assertOk();
        $this->travel(1)->days();
        $this->artisan('recruitment:send-follow-ups');

        Notification::assertSentToTimes($case->scout, PlatformNotification::class, 2);
    });

    it('does not remind again when the same date is saved', function () {
        Notification::fake();
        $case = RecruitmentCase::factory()->followUpOn(today()->toDateString())->create();
        $this->artisan('recruitment:send-follow-ups');

        $this->withToken(bearerFor($case->scout))
            ->patchJson("/api/v1/me/recruitment/{$case->id}", ['follow_up_on' => today()->toDateString(), 'notes' => 'Updated'])
            ->assertOk();
        $this->artisan('recruitment:send-follow-ups');

        Notification::assertSentToTimes($case->scout, PlatformNotification::class, 1);
    });
});
