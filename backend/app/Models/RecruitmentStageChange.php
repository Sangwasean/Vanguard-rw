<?php

namespace App\Models;

use App\Enums\RecruitmentStage;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One move of a recruitment case from one stage to another, kept as the case's history.
 */
#[Fillable(['changed_by_id', 'from_stage', 'to_stage', 'note'])]
class RecruitmentStageChange extends Model
{
    public const UPDATED_AT = null;

    protected $table = 'recruitment_history';

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'from_stage' => RecruitmentStage::class,
            'to_stage' => RecruitmentStage::class,
        ];
    }

    /** @return BelongsTo<RecruitmentCase, $this> */
    public function recruitmentCase(): BelongsTo
    {
        return $this->belongsTo(RecruitmentCase::class);
    }

    /** @return BelongsTo<User, $this> */
    public function changedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'changed_by_id');
    }
}
