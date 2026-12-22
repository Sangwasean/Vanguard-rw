<?php

namespace App\Models;

use Database\Factories\CompetitionSeasonFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * One edition of a competition, with its teams and matches. The table is worked out from its finalized matches.
 */
#[Fillable(['competition_id', 'name', 'starts_on', 'ends_on', 'points_for_win', 'points_for_draw', 'parent_season_id', 'division'])]
class CompetitionSeason extends Model
{
    /** @use HasFactory<CompetitionSeasonFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'starts_on' => 'date',
            'ends_on' => 'date',
            'points_for_win' => 'integer',
            'points_for_draw' => 'integer',
            'schedule' => 'array',
            'awards' => 'array',
        ];
    }

    /** @return BelongsTo<Competition, $this> */
    public function competition(): BelongsTo
    {
        return $this->belongsTo(Competition::class);
    }

    /** @return BelongsToMany<Organization, $this> */
    public function teams(): BelongsToMany
    {
        return $this->belongsToMany(Organization::class, 'competition_teams')->withTimestamps()->orderBy('name');
    }

    /** @return HasMany<Event, $this> */
    public function matches(): HasMany
    {
        return $this->hasMany(Event::class)->where('type', 'MATCH')->orderBy('starts_at');
    }
}
