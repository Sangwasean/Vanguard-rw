<?php

namespace App\Models;

use Database\Factories\EventFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

#[Fillable([
    'type',
    'visibility',
    'sport',
    'title',
    'description',
    'starts_at',
    'ends_at',
    'registration_deadline',
    'fee_rwf',
    'capacity',
    'min_age',
    'max_age',
    'gender',
    'host_name',
    'province',
    'district',
    'sector',
    'venue_name',
    'lat',
    'lng',
    'opponent_organization_id',
    'started_at',
])]
class Event extends Model
{
    /** @use HasFactory<EventFactory> */
    use HasFactory;

    public const TYPES = ['TRYOUT', 'TRAINING_CAMP', 'TOURNAMENT', 'WORKSHOP', 'MATCH'];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'registration_deadline' => 'datetime',
            'published_at' => 'datetime',
            'cancelled_at' => 'datetime',
            'started_at' => 'datetime',
            'fee_rwf' => 'integer',
            'capacity' => 'integer',
            'min_age' => 'integer',
            'max_age' => 'integer',
            'lat' => 'float',
            'lng' => 'float',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function organizer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'organizer_id');
    }

    /** @return BelongsTo<Organization, $this> */
    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    /** @return BelongsTo<Organization, $this> */
    public function opponentOrganization(): BelongsTo
    {
        return $this->belongsTo(Organization::class, 'opponent_organization_id');
    }

    /** @return BelongsTo<CompetitionSeason, $this> */
    public function competitionSeason(): BelongsTo
    {
        return $this->belongsTo(CompetitionSeason::class);
    }

    /** @return HasMany<EventRegistration, $this> */
    public function registrations(): HasMany
    {
        return $this->hasMany(EventRegistration::class);
    }

    /** @return BelongsToMany<User, $this> */
    public function assignedRegistrars(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'event_registrars')->withTimestamps();
    }

    /** @return HasMany<EventLineupEntry, $this> */
    public function lineupEntries(): HasMany
    {
        return $this->hasMany(EventLineupEntry::class);
    }

    /** @return HasOne<EventGameBoard, $this> */
    public function gameBoard(): HasOne
    {
        return $this->hasOne(EventGameBoard::class);
    }

    /**
     * Published, not cancelled, publicly listed events that have not ended.
     *
     * @param  Builder<Event>  $query
     */
    public function scopeListed(Builder $query): void
    {
        $query->whereNotNull('published_at')
            ->whereNull('cancelled_at')
            ->where('visibility', 'PUBLIC')
            ->where('ends_at', '>=', now());
    }

    /**
     * Published, publicly listed matches that were not cancelled: the platform-wide matches section and feed.
     *
     * @param  Builder<Event>  $query
     */
    public function scopePublicMatches(Builder $query): void
    {
        $query->where($this->qualifyColumn('type'), 'MATCH')
            ->whereNotNull($this->qualifyColumn('published_at'))
            ->whereNull($this->qualifyColumn('cancelled_at'))
            ->where($this->qualifyColumn('visibility'), 'PUBLIC');
    }

    /** Whether everyone on the platform can follow this match in the matches section. */
    public function isPublicMatch(): bool
    {
        return $this->type === 'MATCH' && $this->isPublished() && ! $this->isCancelled() && $this->visibility === 'PUBLIC';
    }

    /**
     * UPCOMING until kick-off, LIVE while the game board is open and FINAL once registrars end it.
     */
    public function matchStatus(): string
    {
        return match (true) {
            $this->isCancelled() => 'CANCELLED',
            $this->gameBoard?->isFinal() ?? false => 'FINAL',
            $this->started_at !== null => 'LIVE',
            default => 'UPCOMING',
        };
    }

    public function isPublished(): bool
    {
        return $this->published_at !== null;
    }

    public function isCancelled(): bool
    {
        return $this->cancelled_at !== null;
    }

    public function isOrganizedBy(User $user): bool
    {
        return $this->organizer_id === $user->id;
    }

    /**
     * Whether new registrations are still accepted, ignoring capacity.
     */
    public function acceptsRegistrations(): bool
    {
        return $this->type !== 'MATCH'
            && $this->isPublished()
            && ! $this->isCancelled()
            && $this->starts_at->isFuture()
            && ($this->registration_deadline === null || $this->registration_deadline->isFuture());
    }
}
