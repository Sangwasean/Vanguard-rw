<?php

namespace App\Services\Athletes;

use App\Enums\VerificationDocumentType;
use App\Enums\VerificationStatus;
use App\Exceptions\VerificationAlreadyDecidedException;
use App\Exceptions\VerificationAlreadyPendingException;
use App\Exceptions\VerificationDocumentGoneException;
use App\Models\AthleteProfile;
use App\Models\AthleteVerification;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Handles ID documents that prove an athlete's date of birth.
 *
 * Documents live on the private disk only while they wait for review and are deleted as soon as an admin decides.
 */
class AthleteVerificationService
{
    public function submit(AthleteProfile $athlete, User $submitter, VerificationDocumentType $type, UploadedFile $document): AthleteVerification
    {
        if ($athlete->verifications()->where('status', VerificationStatus::Pending)->exists()) {
            throw new VerificationAlreadyPendingException;
        }

        $extension = $document->guessExtension() ?: 'bin';
        $path = $document->storeAs(AthleteVerification::DIRECTORY, Str::uuid()->toString().'.'.$extension, AthleteVerification::DISK);

        try {
            return DB::transaction(function () use ($athlete, $submitter, $type, $document, $path): AthleteVerification {
                $verification = new AthleteVerification;
                $verification->athleteProfile()->associate($athlete);
                $verification->submitter()->associate($submitter);
                $verification->document_type = $type;
                $verification->document_path = $path;
                $verification->document_mime = $document->getMimeType();
                $verification->claimed_date_of_birth = $athlete->date_of_birth;
                $verification->status = VerificationStatus::Pending;
                $verification->save();

                return $verification;
            });
        } catch (UniqueConstraintViolationException) {
            Storage::disk(AthleteVerification::DISK)->delete($path);

            throw new VerificationAlreadyPendingException;
        }
    }

    /**
     * Streams the document to an admin and records the access.
     */
    public function stream(AthleteVerification $verification, User $viewer, ?string $ipAddress): StreamedResponse
    {
        $disk = Storage::disk(AthleteVerification::DISK);

        if (! $verification->document_path || ! $disk->exists($verification->document_path)) {
            throw new VerificationDocumentGoneException;
        }

        $verification->views()->create([
            'user_id' => $viewer->id,
            'ip_address' => $ipAddress,
            'viewed_at' => now(),
        ]);

        return $disk->response($verification->document_path, 'document', [
            'Content-Type' => $verification->document_mime ?? 'application/octet-stream',
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
            'Content-Security-Policy' => "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
        ], 'inline');
    }

    /**
     * Approves only when the date of birth on the document matches the profile; the guardian corrects the profile otherwise.
     */
    public function approve(AthleteVerification $verification, User $reviewer, string $documentDateOfBirth): AthleteVerification
    {
        return DB::transaction(function () use ($verification, $reviewer, $documentDateOfBirth): AthleteVerification {
            $verification = $this->lockPending($verification);
            $athlete = $verification->athleteProfile()->lockForUpdate()->firstOrFail();

            if ($athlete->date_of_birth->toDateString() !== $documentDateOfBirth) {
                throw ValidationException::withMessages([
                    'document_date_of_birth' => 'The date of birth on the document does not match the profile. Reject it and ask the guardian to correct the profile.',
                ]);
            }

            $athlete->verified_at = now();
            $athlete->save();

            return $this->close($verification, $reviewer, VerificationStatus::Approved, $documentDateOfBirth);
        });
    }

    public function reject(AthleteVerification $verification, User $reviewer, ?string $documentDateOfBirth, string $reason): AthleteVerification
    {
        return DB::transaction(function () use ($verification, $reviewer, $documentDateOfBirth, $reason): AthleteVerification {
            $verification = $this->lockPending($verification);
            $verification->rejection_reason = $reason;

            return $this->close($verification, $reviewer, VerificationStatus::Rejected, $documentDateOfBirth);
        });
    }

    /**
     * Deletes every stored document for the athlete, e.g. before the profile itself is deleted.
     */
    public function purgeDocuments(AthleteProfile $athlete): void
    {
        $paths = $athlete->verifications()->whereNotNull('document_path')->pluck('document_path')->all();

        if ($paths) {
            Storage::disk(AthleteVerification::DISK)->delete($paths);
        }
    }

    private function lockPending(AthleteVerification $verification): AthleteVerification
    {
        $locked = AthleteVerification::query()->lockForUpdate()->findOrFail($verification->id);

        if (! $locked->isPending()) {
            throw new VerificationAlreadyDecidedException;
        }

        return $locked;
    }

    private function close(AthleteVerification $verification, User $reviewer, VerificationStatus $status, ?string $documentDateOfBirth): AthleteVerification
    {
        $path = $verification->document_path;

        $verification->status = $status;
        $verification->document_date_of_birth = $documentDateOfBirth;
        $verification->reviewer()->associate($reviewer);
        $verification->reviewed_at = now();
        $verification->document_path = null;
        $verification->save();

        if ($path) {
            DB::afterCommit(fn () => Storage::disk(AthleteVerification::DISK)->delete($path));
        }

        return $verification;
    }
}
