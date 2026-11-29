<?php

namespace App\Models;

use App\Enums\ScoutApplicationStatus;
use Database\Factories\ScoutApplicationFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A scout's request to be vetted. Scouts cannot see athletes until an administrator approves it. Once approved, the
 * bio, sports and districts form the scout's public profile; phone and reference stay with administrators.
 */
#[Fillable(['organisation', 'scout_role', 'phone', 'reference', 'reason', 'bio', 'sports', 'districts'])]
class ScoutApplication extends Model
{
    /** @use HasFactory<ScoutApplicationFactory> */
    use HasFactory;

    public const SCOUT_ROLES = ['SCOUT', 'COACH', 'ACADEMY_STAFF', 'FEDERATION_OFFICIAL'];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'status' => ScoutApplicationStatus::class,
            'reviewed_at' => 'datetime',
            'sports' => 'array',
            'districts' => 'array',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<User, $this> */
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function isApproved(): bool
    {
        return $this->status === ScoutApplicationStatus::Approved;
    }
}
