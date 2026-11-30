<?php

namespace App\Models;

use App\Enums\CoachJoinRequestStatus;
use Database\Factories\CoachJoinRequestFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A coach's request to join a club's staff. The club's admins accept, which adds the coach to the club, or decline.
 */
#[Fillable(['organization_id', 'user_id', 'message', 'status'])]
class CoachJoinRequest extends Model
{
    /** @use HasFactory<CoachJoinRequestFactory> */
    use HasFactory;

    /** Days before a coach may ask the same club again after it declined. */
    public const ASK_AGAIN_AFTER_DECLINE_DAYS = 30;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'status' => CoachJoinRequestStatus::class,
            'responded_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Organization, $this> */
    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    /** @return BelongsTo<User, $this> */
    public function coach(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /** @return BelongsTo<User, $this> */
    public function respondedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'responded_by_id');
    }

    public function isPending(): bool
    {
        return $this->status === CoachJoinRequestStatus::Pending;
    }

    public function wasDeclinedRecently(): bool
    {
        return $this->status === CoachJoinRequestStatus::Declined
            && $this->responded_at?->gt(now()->subDays(self::ASK_AGAIN_AFTER_DECLINE_DAYS));
    }
}
