<?php

namespace App\Models;

use App\Services\Athletes\AthleteVerificationService;
use Database\Factories\AthleteProfileFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

#[Fillable([
    'first_name',
    'last_name',
    'date_of_birth',
    'gender',
    'province',
    'district',
    'sector',
    'cell',
    'village',
    'bio',
    'height_cm',
    'weight_kg',
    'guardian_relationship',
])]
class AthleteProfile extends Model
{
    /** @use HasFactory<AthleteProfileFactory> */
    use HasFactory;

    public const TIMEZONE = 'Africa/Kigali';

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'date_of_birth' => 'date',
            'height_cm' => 'integer',
            'weight_kg' => 'float',
            'verified_at' => 'datetime',
            'published_at' => 'datetime',
            'owner_confirmed_at' => 'datetime',
        ];
    }

    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    /**
     * Stored ID documents are files, not rows, so remove them before the cascade deletes their records.
     */
    protected static function booted(): void
    {
        static::deleting(function (AthleteProfile $profile): void {
            app(AthleteVerificationService::class)->purgeDocuments($profile);
        });
    }

    /** @return HasMany<AthleteStatLine, $this> */
    public function statLines(): HasMany
    {
        return $this->hasMany(AthleteStatLine::class);
    }

    /** @return HasMany<AthleteVerification, $this> */
    public function verifications(): HasMany
    {
        return $this->hasMany(AthleteVerification::class);
    }

    /** @return BelongsTo<Organization, $this> */
    public function managingOrganization(): BelongsTo
    {
        return $this->belongsTo(Organization::class, 'managed_by_organization_id');
    }

    /** @return BelongsTo<User, $this> */
    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_id');
    }

    /** @return HasMany<AthleteRecordChange, $this> */
    public function recordChanges(): HasMany
    {
        return $this->hasMany(AthleteRecordChange::class);
    }

    /** True for a profile a registrar entered that the family has not yet confirmed. */
    public function isAwaitingOwner(): bool
    {
        return $this->owner_confirmed_at === null;
    }

    /** @return BelongsTo<User, $this> */
    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    /** @return HasMany<AthleteCoachNote, $this> */
    public function coachNotes(): HasMany
    {
        return $this->hasMany(AthleteCoachNote::class)->latest('id');
    }

    /** @return HasMany<PlayerEvaluation, $this> */
    public function evaluations(): HasMany
    {
        return $this->hasMany(PlayerEvaluation::class)->latest('evaluated_on')->latest('id');
    }

    /** @return HasMany<DevelopmentPlan, $this> */
    public function developmentPlans(): HasMany
    {
        return $this->hasMany(DevelopmentPlan::class)->orderByRaw("case when status = 'ACTIVE' then 0 else 1 end")->latest('starts_on')->latest('id');
    }

    /** @return HasMany<PlayerHighlight, $this> */
    public function highlights(): HasMany
    {
        return $this->hasMany(PlayerHighlight::class)->latest('id');
    }

    /** @return HasMany<AthleteSport, $this> */
    public function sports(): HasMany
    {
        return $this->hasMany(AthleteSport::class)->orderByDesc('is_primary')->orderBy('id');
    }

    /** @return HasMany<OrganizationRosterEntry, $this> */
    public function organizationRosterEntries(): HasMany
    {
        return $this->hasMany(OrganizationRosterEntry::class);
    }

    /** @return HasMany<AthleteMilestone, $this> */
    public function milestones(): HasMany
    {
        return $this->hasMany(AthleteMilestone::class)->orderByDesc('achieved_on');
    }

    /**
     * @param  Builder<AthleteProfile>  $query
     */
    public function scopePublished(Builder $query): void
    {
        $query->whereNotNull('published_at');
    }

    public function age(): int
    {
        return (int) $this->date_of_birth->diffInYears(Carbon::today(self::TIMEZONE));
    }

    public function isMinor(): bool
    {
        return $this->age() < 18;
    }

    /** The name shown to the wider platform: minors appear with their last initial only ("Aline U."). */
    public function publicName(): string
    {
        $lastName = $this->isMinor() ? mb_substr((string) $this->last_name, 0, 1).'.' : $this->last_name;

        return trim("{$this->first_name} {$lastName}");
    }

    public function isPublished(): bool
    {
        return $this->published_at !== null;
    }

    public function isVerified(): bool
    {
        return $this->verified_at !== null;
    }
}
