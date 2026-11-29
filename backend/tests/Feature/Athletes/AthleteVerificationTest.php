<?php

use App\Enums\Role;
use App\Enums\VerificationStatus;
use App\Models\AthleteProfile;
use App\Models\AthleteVerification;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Storage::fake(AthleteVerification::DISK);
});

function admin(): User
{
    return User::factory()->withRole(Role::SuperAdmin)->create();
}

/** A valid profile update payload for the athlete, with the given overrides. */
function profileUpdatePayload(AthleteProfile $athlete, array $overrides = []): array
{
    return array_replace([
        'firstName' => $athlete->first_name,
        'lastName' => $athlete->last_name,
        'dateOfBirth' => $athlete->date_of_birth->toDateString(),
        'gender' => $athlete->gender,
        'location' => ['province' => 'City of Kigali', 'district' => 'Gasabo', 'sector' => 'Gisozi'],
        'bio' => $athlete->bio,
        'sports' => [['sport' => 'SOCCER', 'isPrimary' => true, 'position' => 'ST', 'dominantSide' => 'RIGHT', 'yearsPlaying' => 3, 'style' => null]],
        'milestones' => [],
        'guardianRelationship' => 'parent',
        'consent' => true,
    ], $overrides);
}

/** A real 1x1 PNG, so content-based type detection sees an image. */
function documentUpload(string $name = 'birth-certificate.png'): UploadedFile
{
    $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');

    return UploadedFile::fake()->createWithContent($name, $png);
}

describe('submitting a document', function () {
    it('stores the document privately and queues it for review', function () {
        $athlete = AthleteProfile::factory()->create();

        $response = $this->withToken(bearerFor($athlete->owner))
            ->post("/api/v1/athletes/{$athlete->slug}/verifications", [
                'document_type' => 'BIRTH_CERTIFICATE',
                'document' => documentUpload(),
            ], ['Accept' => 'application/json'])
            ->assertCreated()
            ->assertJsonPath('data.status', 'PENDING')
            ->assertJsonPath('data.documentType', 'BIRTH_CERTIFICATE');

        expect($response->json('data'))->not->toHaveKeys(['athleteName', 'claimedDob', 'documentAvailable']);

        $verification = AthleteVerification::sole();
        expect($verification->document_path)->toStartWith('verification-documents/')
            ->and($verification->document_path)->not->toContain('birth-certificate')
            ->and($verification->claimed_date_of_birth->toDateString())->toBe($athlete->date_of_birth->toDateString());
        Storage::disk(AthleteVerification::DISK)->assertExists($verification->document_path);
    });

    it('allows only one pending document per athlete', function () {
        $athlete = AthleteProfile::factory()->create();
        AthleteVerification::factory()->for($athlete)->create();

        $this->withToken(bearerFor($athlete->owner))
            ->post("/api/v1/athletes/{$athlete->slug}/verifications", [
                'document_type' => 'NATIONAL_ID',
                'document' => documentUpload(),
            ], ['Accept' => 'application/json'])
            ->assertStatus(409)
            ->assertJsonPath('code', 'VERIFICATION_ALREADY_PENDING');

        expect(AthleteVerification::count())->toBe(1);
    });

    it('rejects files that are not images or PDFs', function () {
        $athlete = AthleteProfile::factory()->create();

        $this->withToken(bearerFor($athlete->owner))
            ->post("/api/v1/athletes/{$athlete->slug}/verifications", [
                'document_type' => 'PASSPORT',
                'document' => UploadedFile::fake()->create('passport.php', 10, 'application/x-php'),
            ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['document']);
    });

    it('rejects oversized files and unknown document types', function () {
        $athlete = AthleteProfile::factory()->create();

        $this->withToken(bearerFor($athlete->owner))
            ->post("/api/v1/athletes/{$athlete->slug}/verifications", [
                'document_type' => 'LIBRARY_CARD',
                'document' => UploadedFile::fake()->create('big.pdf', 6000, 'application/pdf'),
            ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['document', 'document_type']);
    });

    it('only lets the owner submit or see the status', function () {
        $athlete = AthleteProfile::factory()->create();
        $otherParent = bearerFor(User::factory()->guardian()->create());

        $this->withToken($otherParent)
            ->post("/api/v1/athletes/{$athlete->slug}/verifications", [
                'document_type' => 'NATIONAL_ID',
                'document' => documentUpload(),
            ], ['Accept' => 'application/json'])
            ->assertForbidden();

        $this->withToken($otherParent)
            ->getJson("/api/v1/athletes/{$athlete->slug}/verifications")
            ->assertForbidden();

        expect(AthleteVerification::count())->toBe(0);
    });

    it('shows the owner their submission history', function () {
        $athlete = AthleteProfile::factory()->create();
        AthleteVerification::factory()->for($athlete)->create([
            'status' => VerificationStatus::Rejected,
            'rejection_reason' => 'The photo is blurred.',
            'document_path' => null,
        ]);

        $this->withToken(bearerFor($athlete->owner))
            ->getJson("/api/v1/athletes/{$athlete->slug}/verifications")
            ->assertOk()
            ->assertJsonPath('data.0.status', 'REJECTED')
            ->assertJsonPath('data.0.rejectionReason', 'The photo is blurred.');
    });
});

describe('the admin queue', function () {
    it('lists pending submissions with what the reviewer needs', function () {
        $athlete = AthleteProfile::factory()->create(['first_name' => 'Aline', 'last_name' => 'Uwase']);
        $athlete->owner->update(['first_name' => 'Marie', 'last_name' => 'Uwase']);
        AthleteVerification::factory()->for($athlete)->create();
        AthleteVerification::factory()->create(['status' => VerificationStatus::Approved, 'document_path' => null]);

        $this->withToken(bearerFor(admin()))
            ->getJson('/api/v1/admin/verifications')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.athleteName', 'Aline Uwase')
            ->assertJsonPath('data.0.guardianName', 'Marie Uwase')
            ->assertJsonPath('data.0.claimedDob', $athlete->date_of_birth->toDateString())
            ->assertJsonPath('data.0.documentAvailable', true);
    });

    it('is closed to everyone except platform admins', function (Role $role) {
        $verification = AthleteVerification::factory()->withStoredDocument()->create();
        $token = bearerFor(User::factory()->withRole($role)->create());

        $this->withToken($token)->getJson('/api/v1/admin/verifications')->assertForbidden();
        $this->withToken($token)->get("/api/v1/admin/verifications/{$verification->id}/document")->assertForbidden();
        $this->withToken($token)
            ->postJson("/api/v1/admin/verifications/{$verification->id}/decision", ['decision' => 'reject', 'reason' => 'x'])
            ->assertForbidden();

        expect($verification->views()->count())->toBe(0);
    })->with([Role::Guardian, Role::Scout, Role::OrgAdmin, Role::EventOrganizer]);

    it('streams the document to an admin and logs the view', function () {
        $verification = AthleteVerification::factory()->withStoredDocument()->create();
        $admin = admin();

        $response = $this->withToken(bearerFor($admin))
            ->get("/api/v1/admin/verifications/{$verification->id}/document")
            ->assertOk()
            ->assertHeader('Content-Type', 'image/png')
            ->assertHeader('X-Content-Type-Options', 'nosniff');

        expect($response->streamedContent())->toBe('fake-image-bytes')
            ->and($response->headers->get('Cache-Control'))->toContain('no-store')
            ->and($verification->views()->sole()->user_id)->toBe($admin->id);
    });
});

describe('deciding', function () {
    it('approves a matching document, verifies the athlete and deletes the file', function () {
        $athlete = AthleteProfile::factory()->aged(15)->create();
        $verification = AthleteVerification::factory()->for($athlete)->withStoredDocument()->create();
        $path = $verification->document_path;
        $admin = admin();

        $this->withToken(bearerFor($admin))
            ->postJson("/api/v1/admin/verifications/{$verification->id}/decision", [
                'decision' => 'approve',
                'document_date_of_birth' => $athlete->date_of_birth->toDateString(),
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'APPROVED')
            ->assertJsonPath('data.documentAvailable', false);

        $verification->refresh();
        expect($athlete->fresh()->isVerified())->toBeTrue()
            ->and($verification->reviewed_by)->toBe($admin->id)
            ->and($verification->reviewed_at)->not->toBeNull()
            ->and($verification->document_path)->toBeNull();
        Storage::disk(AthleteVerification::DISK)->assertMissing($path);
    });

    it('refuses to approve when the dates of birth differ', function () {
        $athlete = AthleteProfile::factory()->aged(15)->create();
        $verification = AthleteVerification::factory()->for($athlete)->withStoredDocument()->create();

        $this->withToken(bearerFor(admin()))
            ->postJson("/api/v1/admin/verifications/{$verification->id}/decision", [
                'decision' => 'approve',
                'document_date_of_birth' => $athlete->date_of_birth->copy()->subYear()->toDateString(),
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['document_date_of_birth']);

        expect($athlete->fresh()->isVerified())->toBeFalse()
            ->and($verification->fresh()->isPending())->toBeTrue();
        Storage::disk(AthleteVerification::DISK)->assertExists($verification->document_path);
    });

    it('rejects with a reason the owner can read, and deletes the file', function () {
        $verification = AthleteVerification::factory()->withStoredDocument()->create();
        $path = $verification->document_path;

        $this->withToken(bearerFor(admin()))
            ->postJson("/api/v1/admin/verifications/{$verification->id}/decision", [
                'decision' => 'reject',
                'document_date_of_birth' => '2010-01-01',
                'reason' => 'The date on the document does not match the profile.',
            ])
            ->assertOk()
            ->assertJsonPath('data.status', 'REJECTED');

        expect($verification->athleteProfile->fresh()->isVerified())->toBeFalse()
            ->and($verification->fresh()->rejection_reason)->toBe('The date on the document does not match the profile.');
        Storage::disk(AthleteVerification::DISK)->assertMissing($path);
    });

    it('requires a reason to reject and a date to approve', function () {
        $verification = AthleteVerification::factory()->create();
        $token = bearerFor(admin());

        $this->withToken($token)
            ->postJson("/api/v1/admin/verifications/{$verification->id}/decision", ['decision' => 'reject'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['reason']);

        $this->withToken($token)
            ->postJson("/api/v1/admin/verifications/{$verification->id}/decision", ['decision' => 'approve'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['document_date_of_birth']);
    });

    it('cannot decide the same submission twice or open a deleted document', function () {
        $verification = AthleteVerification::factory()->create([
            'status' => VerificationStatus::Rejected,
            'document_path' => null,
        ]);
        $token = bearerFor(admin());

        $this->withToken($token)
            ->postJson("/api/v1/admin/verifications/{$verification->id}/decision", ['decision' => 'reject', 'reason' => 'Again'])
            ->assertStatus(409)
            ->assertJsonPath('code', 'VERIFICATION_ALREADY_DECIDED');

        $this->withToken($token)
            ->get("/api/v1/admin/verifications/{$verification->id}/document", ['Accept' => 'application/json'])
            ->assertStatus(410)
            ->assertJsonPath('code', 'VERIFICATION_DOCUMENT_GONE');
    });
});

describe('keeping verification honest', function () {
    it('clears the badge when the owner changes the date of birth', function () {
        $athlete = AthleteProfile::factory()->aged(15)->verified()->playing('SOCCER', 'ST')->create();

        $payload = profileUpdatePayload($athlete, [
            'dateOfBirth' => $athlete->date_of_birth->copy()->subYear()->toDateString(),
        ]);

        $this->withToken(bearerFor($athlete->owner))
            ->putJson("/api/v1/athletes/{$athlete->slug}", $payload)
            ->assertOk()
            ->assertJsonPath('data.verified', false);
    });

    it('keeps the badge when other details change', function () {
        $athlete = AthleteProfile::factory()->aged(15)->verified()->create();

        $this->withToken(bearerFor($athlete->owner))
            ->putJson("/api/v1/athletes/{$athlete->slug}", profileUpdatePayload($athlete, [
                'bio' => 'Now plays on the wing.',
            ]))
            ->assertOk()
            ->assertJsonPath('data.verified', true);
    });

    it('deletes stored documents when the profile is deleted', function () {
        $verification = AthleteVerification::factory()->withStoredDocument()->create();
        $path = $verification->document_path;

        $this->withToken(bearerFor($verification->athleteProfile->owner))
            ->deleteJson("/api/v1/athletes/{$verification->athleteProfile->slug}")
            ->assertNoContent();

        Storage::disk(AthleteVerification::DISK)->assertMissing($path);
        expect(AthleteVerification::count())->toBe(0);
    });
});
