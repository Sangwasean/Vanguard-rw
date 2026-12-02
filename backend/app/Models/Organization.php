<?php

namespace App\Models;

use App\Enums\OrganizationType;
use App\Enums\RosterStatus;
use Database\Factories\OrganizationFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'name',
    'country',
    'type',
    'sports',
    'province',
    'district',
    'sector',
    'founded',
    'description',
    'age_groups',
    'schedule',
    'facilities',
    'contact_email',
    'affiliation',
    'license_number',
])]
class Organization extends Model
{
    /** @use HasFactory<OrganizationFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'type' => OrganizationType::class,
            'sports' => 'array',
            'age_groups' => 'array',
            'founded' => 'integer',
            'verified_at' => 'datetime',
        ];
    }

    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    /** @return BelongsToMany<User, $this> */
    public function admins(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'organization_admins')->withTimestamps();
    }

    /** @return BelongsToMany<User, $this> */
    public function registrars(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'organization_registrars')->withPivot('appointed_by_id')->withTimestamps();
    }

    /** @return BelongsToMany<User, $this> */
    public function coaches(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'organization_coaches')->withPivot(['appointed_by_id', 'title'])->withTimestamps();
    }

    /** @return HasMany<CoachJoinRequest, $this> */
    public function coachJoinRequests(): HasMany
    {
        return $this->hasMany(CoachJoinRequest::class);
    }

    /** @return HasMany<OrganizationRosterEntry, $this> */
    public function rosterEntries(): HasMany
    {
        return $this->hasMany(OrganizationRosterEntry::class);
    }

    /** @return HasMany<OrganizationRosterEntry, $this> */
    public function confirmedRosterEntries(): HasMany
    {
        return $this->rosterEntries()->where('status', RosterStatus::Confirmed);
    }

    /** @return HasMany<OrganizationAnnouncement, $this> */
    public function announcements(): HasMany
    {
        return $this->hasMany(OrganizationAnnouncement::class)->latest('id');
    }

    /** @return BelongsToMany<User, $this> */
    public function followers(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'organization_followers')->withTimestamps();
    }

    public function isAdministeredBy(User $user): bool
    {
        return $this->admins()->whereKey($user->id)->exists();
    }
}
