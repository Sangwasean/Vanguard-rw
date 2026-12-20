<?php

namespace App\Models;

use App\Enums\CompetitionFormat;
use App\Enums\Role;
use Database\Factories\CompetitionFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A league, tournament or cup run by an organisation (usually a federation or school league), split into seasons.
 */
#[Fillable(['slug', 'name', 'sport', 'format', 'age_group', 'gender', 'organization_id', 'created_by_id', 'description'])]
class Competition extends Model
{
    /** @use HasFactory<CompetitionFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['format' => CompetitionFormat::class];
    }

    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    /** Platform admins and the admins of the organising organisation manage a competition. */
    public function isManagedBy(?User $user): bool
    {
        return $user !== null && ($user->hasRole(Role::SuperAdmin) || $this->organization->isAdministeredBy($user));
    }

    /** @return BelongsTo<Organization, $this> */
    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    /** @return HasMany<CompetitionSeason, $this> */
    public function seasons(): HasMany
    {
        return $this->hasMany(CompetitionSeason::class)->latest('starts_on')->latest('id');
    }
}
