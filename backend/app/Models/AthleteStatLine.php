<?php

namespace App\Models;

use App\Services\Rankings\SportStatistics;
use Database\Factories\AthleteStatLineFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One athlete's statistics for one sport and season, recorded by a registrar.
 *
 * @property array<string, int|float> $metrics
 */
#[Fillable(['sport', 'season', 'metrics'])]
class AthleteStatLine extends Model
{
    /** @use HasFactory<AthleteStatLineFactory> */
    use HasFactory;

    /** Entered by a registrar. */
    public const SOURCE_MANUAL = 'MANUAL';

    /** Rebuilt from finalized match game boards. */
    public const SOURCE_GAME = 'GAME';

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'metrics' => 'array',
            'rating' => 'float',
            'qualified' => 'boolean',
        ];
    }

    /**
     * Lines that count for rankings: game-board sports use only finalized game boards, other sports use registrar lines.
     *
     * @param  Builder<AthleteStatLine>  $query
     */
    public function scopeCountsForRankings(Builder $query): void
    {
        $query->where(fn (Builder $lines) => $lines
            ->whereNotIn('sport', SportStatistics::GAME_BOARD_SPORTS)
            ->orWhere('source', self::SOURCE_GAME));
    }

    /** @return BelongsTo<AthleteProfile, $this> */
    public function athleteProfile(): BelongsTo
    {
        return $this->belongsTo(AthleteProfile::class);
    }

    /** @return BelongsTo<User, $this> */
    public function recordedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by_id');
    }

    /** @return BelongsTo<Organization, $this> */
    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }
}
