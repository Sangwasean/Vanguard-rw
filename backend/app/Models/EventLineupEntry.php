<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['organization_id', 'athlete_profile_id', 'jersey_number'])]
class EventLineupEntry extends Model
{
    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /** @return BelongsTo<Organization, $this> */
    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    /** @return BelongsTo<AthleteProfile, $this> */
    public function athlete(): BelongsTo
    {
        return $this->belongsTo(AthleteProfile::class, 'athlete_profile_id');
    }

    /**
     * The player's name on public match pages: minors with their last initial only, and players without a published
     * profile by shirt number.
     */
    public function publicPlayerName(): string
    {
        return $this->athlete?->isPublished() ? $this->athlete->publicName() : "Player #{$this->jersey_number}";
    }
}
