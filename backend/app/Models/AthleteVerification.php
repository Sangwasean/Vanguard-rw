<?php

namespace App\Models;

use App\Enums\VerificationDocumentType;
use App\Enums\VerificationStatus;
use Database\Factories\AthleteVerificationFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * An ID document submitted to prove an athlete's date of birth. The file is deleted once an admin decides.
 */
class AthleteVerification extends Model
{
    /** @use HasFactory<AthleteVerificationFactory> */
    use HasFactory;

    /** Private disk that holds documents awaiting review. */
    public const DISK = 'local';

    public const DIRECTORY = 'verification-documents';

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'document_type' => VerificationDocumentType::class,
            'status' => VerificationStatus::class,
            'claimed_date_of_birth' => 'date',
            'document_date_of_birth' => 'date',
            'reviewed_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<AthleteProfile, $this> */
    public function athleteProfile(): BelongsTo
    {
        return $this->belongsTo(AthleteProfile::class);
    }

    /** @return BelongsTo<User, $this> */
    public function submitter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'submitted_by');
    }

    /** @return BelongsTo<User, $this> */
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    /** @return HasMany<AthleteVerificationView, $this> */
    public function views(): HasMany
    {
        return $this->hasMany(AthleteVerificationView::class);
    }

    public function isPending(): bool
    {
        return $this->status === VerificationStatus::Pending;
    }
}
