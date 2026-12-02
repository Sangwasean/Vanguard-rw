<?php

namespace App\Models;

use Database\Factories\AthleteMilestoneFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['title', 'sport', 'achieved_on', 'source', 'published_at', 'body', 'attachments', 'mentions'])]
class AthleteMilestone extends Model
{
    /** @use HasFactory<AthleteMilestoneFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'achieved_on' => 'date',
            'verified_at' => 'datetime',
            'published_at' => 'datetime',
            'attachments' => 'array',
            'mentions' => 'array',
        ];
    }

    /** @return BelongsTo<AthleteProfile, $this> */
    public function athleteProfile(): BelongsTo
    {
        return $this->belongsTo(AthleteProfile::class);
    }

    public function likes(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'milestone_likes', 'milestone_id');
    }

    public function comments(): HasMany
    {
        return $this->hasMany(MilestoneComment::class, 'milestone_id');
    }
}
