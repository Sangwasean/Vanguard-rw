<?php

namespace App\Models;

use App\Enums\DevelopmentGoalStatus;
use Database\Factories\DevelopmentGoalFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One goal in a development plan, such as "2 key passes per game". When it names a match statistic, the target is per
 * game (or a percentage, or the match rating), and the baseline is the athlete's level before the plan started.
 */
#[Fillable(['development_plan_id', 'title', 'stat_key', 'target_value', 'baseline_value', 'due_on', 'status', 'achieved_at', 'coach_comment'])]
class DevelopmentGoal extends Model
{
    /** @use HasFactory<DevelopmentGoalFactory> */
    use HasFactory;

    /** @var array<string, mixed> */
    protected $attributes = ['status' => 'OPEN'];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'target_value' => 'float',
            'baseline_value' => 'float',
            'due_on' => 'date',
            'achieved_at' => 'datetime',
            'status' => DevelopmentGoalStatus::class,
        ];
    }

    /** @return BelongsTo<DevelopmentPlan, $this> */
    public function plan(): BelongsTo
    {
        return $this->belongsTo(DevelopmentPlan::class, 'development_plan_id');
    }
}
