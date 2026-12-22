<?php

namespace App\Models;

use App\Enums\SpotlightCategory;
use App\Enums\SpotlightStatus;
use Database\Factories\SpotlightFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * An athlete featured on the public spotlight page, such as "Player of the week". The stats are a snapshot of the
 * verified match numbers that earned it.
 */
#[Fillable(['category', 'athlete_profile_id', 'organization_id', 'sport', 'period_start', 'period_end', 'headline', 'reason', 'stats', 'status', 'created_by_id', 'decided_by_id', 'decided_at', 'published_at'])]
class Spotlight extends Model
{
    /** @use HasFactory<SpotlightFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'category' => SpotlightCategory::class,
            'status' => SpotlightStatus::class,
            'stats' => 'array',
            'period_start' => 'date',
            'period_end' => 'date',
            'decided_at' => 'datetime',
            'published_at' => 'datetime',
        ];
    }

    /** @param Builder<Spotlight> $query */
    public function scopePublished(Builder $query): void
    {
        $query->where('status', SpotlightStatus::Published);
    }

    public function publish(?User $by): void
    {
        $this->update([
            'status' => SpotlightStatus::Published,
            'decided_by_id' => $by?->id,
            'decided_at' => now(),
            'published_at' => now(),
        ]);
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
    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_id');
    }
}
