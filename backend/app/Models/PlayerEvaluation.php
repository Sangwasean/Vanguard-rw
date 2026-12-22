<?php

namespace App\Models;

use Database\Factories\PlayerEvaluationFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A coach's structured assessment of one of their athletes. Every 1 to 10 rating carries the evidence behind it, such
 * as a match moment or a training drill, so the family and scouts can see why a score was given.
 *
 * @property array<string, array{score: int, evidence: string}> $ratings
 */
#[Fillable(['athlete_profile_id', 'organization_id', 'author_id', 'event_id', 'sport', 'position', 'evaluated_on', 'period', 'ratings', 'overall', 'strengths', 'areas_to_improve', 'summary', 'shared_with_scouts'])]
class PlayerEvaluation extends Model
{
    /** @use HasFactory<PlayerEvaluationFactory> */
    use HasFactory;

    /** The same attributes scouts rate, so a coach's and a scout's view of a player line up. */
    public const ATTRIBUTES = [...ScoutingReport::ATTRIBUTES, 'communication', 'leadership', 'training_attendance'];

    /** An evaluation rates at least this many attributes, so the radar chart has a shape. */
    public const MIN_RATED = 3;

    /** @var array<string, mixed> */
    protected $attributes = ['shared_with_scouts' => false];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'ratings' => 'array',
            'overall' => 'float',
            'evaluated_on' => 'date',
            'shared_with_scouts' => 'boolean',
        ];
    }

    /**
     * The average score, out of 10 with one decimal.
     *
     * @param  array<string, array{score: int, evidence: string}>  $ratings
     */
    public static function overallOf(array $ratings): float
    {
        $scores = array_column($ratings, 'score');

        return $scores === [] ? 0.0 : round(array_sum($scores) / count($scores), 1);
    }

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

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }
}
