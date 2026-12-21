<?php

namespace App\Models;

use App\Services\Athletes\AthleteSearch;
use Database\Factories\SavedSearchFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A talent search a scout saved, optionally with a daily alert when newly published athletes match it.
 *
 * @property array<string, mixed> $filters
 */
#[Fillable(['name', 'filters', 'alerts', 'last_checked_at'])]
class SavedSearch extends Model
{
    /** @use HasFactory<SavedSearchFactory> */
    use HasFactory;

    public const MAX_PER_USER = 20;

    /** @var array<string, mixed> */
    protected $attributes = ['alerts' => true];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'filters' => 'array',
            'alerts' => 'boolean',
            'last_checked_at' => 'datetime',
        ];
    }

    /** @return Builder<AthleteProfile> */
    public function matches(): Builder
    {
        return AthleteSearch::query($this->filters);
    }

    /** Athletes published since the last alert (or since the search was saved). */
    public function newMatches(): Builder
    {
        return $this->matches()->where('published_at', '>', $this->last_checked_at ?? $this->created_at);
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
