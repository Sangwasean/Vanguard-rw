<?php

namespace App\Models;

use App\Enums\RecruitmentStage;
use Database\Factories\RecruitmentCaseFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * One athlete in one scout's private recruitment pipeline. Only the scout who owns the case can see it.
 */
#[Fillable(['athlete_profile_id', 'stage', 'notes', 'follow_up_on', 'follow_up_note'])]
class RecruitmentCase extends Model
{
    /** @use HasFactory<RecruitmentCaseFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'stage' => RecruitmentStage::class,
            'follow_up_on' => 'date',
            'reminded_at' => 'datetime',
            'stage_changed_at' => 'datetime',
        ];
    }

    /**
     * Move the case to a new stage and record the change. Does nothing when the stage is unchanged.
     */
    public function moveTo(RecruitmentStage $stage, User $by, ?string $note = null): void
    {
        if ($this->exists && $this->stage === $stage) {
            return;
        }

        $from = $this->exists ? $this->stage : null;
        $this->stage = $stage;
        $this->stage_changed_at = now();
        if ($stage->isFinal()) {
            $this->follow_up_on = null;
            $this->follow_up_note = null;
        }
        $this->save();

        $this->history()->create([
            'changed_by_id' => $by->id,
            'from_stage' => $from,
            'to_stage' => $stage,
            'note' => $note,
        ]);
    }

    /** @return BelongsTo<User, $this> */
    public function scout(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /** @return BelongsTo<User, $this> */
    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to_id');
    }

    /** @return BelongsTo<AthleteProfile, $this> */
    public function athleteProfile(): BelongsTo
    {
        return $this->belongsTo(AthleteProfile::class);
    }

    /** @return HasMany<RecruitmentStageChange, $this> */
    public function history(): HasMany
    {
        return $this->hasMany(RecruitmentStageChange::class)->latest('id');
    }
}
