<?php

namespace App\Models;

use App\Enums\ScoutingRecommendation;
use Database\Factories\ScoutingReportFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A scout's structured evaluation of an athlete they watched. Ratings are the scout's own opinion, kept apart from
 * verified match statistics, and only the scout who wrote the report can see it.
 *
 * @property array<string, int> $ratings
 */
#[Fillable(['athlete_profile_id', 'event_id', 'sport', 'position', 'observed_on', 'ratings', 'strengths', 'weaknesses', 'summary', 'recommendation'])]
class ScoutingReport extends Model
{
    /** @use HasFactory<ScoutingReportFactory> */
    use HasFactory;

    /** What a scout can rate, each from 1 to 10. A report rates at least one. */
    public const ATTRIBUTES = [
        'technique', 'passing', 'shooting', 'defending', 'physical',
        'speed', 'tactical_awareness', 'decision_making', 'teamwork', 'discipline',
    ];

    public const MIN_RATING = 1;

    public const MAX_RATING = 10;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'ratings' => 'array',
            'observed_on' => 'date',
            'recommendation' => ScoutingRecommendation::class,
        ];
    }

    /** The average of the rated attributes, out of 10, with one decimal. */
    public function averageRating(): ?float
    {
        $ratings = array_filter($this->ratings ?? [], 'is_int');

        return $ratings === [] ? null : round(array_sum($ratings) / count($ratings), 1);
    }

    /** @return BelongsTo<User, $this> */
    public function scout(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /** @return BelongsTo<AthleteProfile, $this> */
    public function athleteProfile(): BelongsTo
    {
        return $this->belongsTo(AthleteProfile::class);
    }

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }
}
