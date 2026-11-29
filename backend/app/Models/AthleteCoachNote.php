<?php

namespace App\Models;

use Database\Factories\AthleteCoachNoteFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A coach's note on one of their club's athletes, such as a training focus or match feedback. The athlete's family,
 * coaches and registrars can read it.
 */
#[Fillable(['athlete_profile_id', 'organization_id', 'author_id', 'body'])]
class AthleteCoachNote extends Model
{
    /** @use HasFactory<AthleteCoachNoteFactory> */
    use HasFactory;

    /** @return BelongsTo<AthleteProfile, $this> */
    public function athleteProfile(): BelongsTo
    {
        return $this->belongsTo(AthleteProfile::class);
    }

    /** @return BelongsTo<Organization, $this> */
    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    /** @return BelongsTo<User, $this> */
    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }
}
