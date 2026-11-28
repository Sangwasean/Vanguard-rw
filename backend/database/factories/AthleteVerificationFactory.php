<?php

namespace Database\Factories;

use App\Enums\VerificationDocumentType;
use App\Enums\VerificationStatus;
use App\Models\AthleteProfile;
use App\Models\AthleteVerification;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * @extends Factory<AthleteVerification>
 */
class AthleteVerificationFactory extends Factory
{
    public function definition(): array
    {
        return [
            'athlete_profile_id' => AthleteProfile::factory(),
            'submitted_by' => fn (array $attributes) => AthleteProfile::find($attributes['athlete_profile_id'])?->owner_id,
            'document_type' => VerificationDocumentType::BirthCertificate,
            'document_path' => AthleteVerification::DIRECTORY.'/'.Str::uuid().'.png',
            'document_mime' => 'image/png',
            'claimed_date_of_birth' => fn (array $attributes) => AthleteProfile::find($attributes['athlete_profile_id'])?->date_of_birth,
            'status' => VerificationStatus::Pending,
        ];
    }

    /**
     * Writes a placeholder file at the document path on the (faked) private disk.
     */
    public function withStoredDocument(): static
    {
        return $this->afterCreating(function (AthleteVerification $verification): void {
            Storage::disk(AthleteVerification::DISK)->put($verification->document_path, 'fake-image-bytes');
        });
    }
}
