<?php

namespace App\Models;

use App\Enums\DevelopmentPlanStatus;
use Database\Factories\DevelopmentPlanFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A coach's development plan for one athlete: a focus for a period, broken into goals. Goals linked to a match
 * statistic track progress from finalized game boards played since the plan started.
 */
#[Fillable(['athlete_profile_id', 'organization_id', 'author_id', 'sport', 'title', 'focus', 'starts_on', 'ends_on', 'status'])]
class DevelopmentPlan extends Model
{
    /** @use HasFactory<DevelopmentPlanFactory> */
    use HasFactory;

    /** @var array<string, mixed> */
    protected $attributes = ['status' => 'ACTIVE'];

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
            'status' => DevelopmentPlanStatus::class,
        ];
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

    /** @return HasMany<DevelopmentGoal, $this> */
    public function goals(): HasMany
    {
        return $this->hasMany(DevelopmentGoal::class)->orderBy('id');
    }
}
