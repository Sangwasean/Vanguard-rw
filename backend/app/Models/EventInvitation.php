<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['event_id', 'athlete_profile_id', 'status'])]
class EventInvitation extends Model
{
    public const PENDING = 'PENDING';

    public const ACCEPTED = 'ACCEPTED';

    public const DECLINED = 'DECLINED';

    /** @return BelongsTo<AthleteProfile, $this> */
    public function athleteProfile(): BelongsTo
    {
        return $this->belongsTo(AthleteProfile::class);
    }
}
