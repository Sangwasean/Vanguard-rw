<?php

namespace App\Models;

use App\Enums\RosterInitiator;
use App\Enums\RosterStatus;
use Database\Factories\OrganizationRosterEntryFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * An athlete's place on an organization's roster. Either the organization invites and the guardian decides,
 * or the guardian asks to join and the organization decides.
 */
#[Fillable(['organization_id', 'athlete_profile_id'])]
class OrganizationRosterEntry extends Model
{
    /** @use HasFactory<OrganizationRosterEntryFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'status' => RosterStatus::class,
            'initiated_by' => RosterInitiator::class,
            'responded_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Organization, $this> */
    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    /** @return BelongsTo<AthleteProfile, $this> */
    public function athleteProfile(): BelongsTo
    {
        return $this->belongsTo(AthleteProfile::class);
    }

    /** @return BelongsTo<User, $this> */
    public function invitedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'invited_by_id');
    }

    public function isGuardianRequest(): bool
    {
        return $this->initiated_by === RosterInitiator::Guardian;
    }

    public function respond(RosterStatus $status): void
    {
        $this->status = $status;
        $this->responded_at = now();
        $this->save();
    }
}
