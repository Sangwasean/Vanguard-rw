<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\WithoutTimestamps;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Audit record: who opened a verification document and when.
 */
#[Fillable(['user_id', 'ip_address', 'viewed_at'])]
#[WithoutTimestamps]
class AthleteVerificationView extends Model
{
    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'viewed_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<AthleteVerification, $this> */
    public function verification(): BelongsTo
    {
        return $this->belongsTo(AthleteVerification::class, 'athlete_verification_id');
    }
}
