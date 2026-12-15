<?php

namespace App\Models;

use App\Enums\NotificationCategory;
use App\Enums\Role;
use App\Enums\RosterStatus;
use App\Notifications\Auth\ResetPasswordNotification;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Laravel\Sanctum\HasApiTokens;

#[Fillable([
    'first_name',
    'last_name',
    'phone',
    'gender',
    'email',
    'password',
    'email_verified_at',
    'email_verification_token_hash',
    'email_verification_token_expires_at',
    'is_onboarded',
    'onboarding_step',
])]
#[Hidden(['password', 'email_verification_token_hash', 'email_verification_token_expires_at', 'avatar_path'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    /**
     * Profile pictures are private files, only ever served through signed links.
     */
    public const AVATAR_DISK = 'local';

    /**
     * A deleted account takes its profile picture with it, once the deletion is committed.
     */
    protected static function booted(): void
    {
        static::deleted(function (User $user): void {
            $path = $user->avatar_path;
            if ($path) {
                DB::afterCommit(fn () => Storage::disk(self::AVATAR_DISK)->delete($path));
            }
        });
    }

    /**
     * Identifies the current picture. Every upload gets a new random file name, so the version changes with the picture.
     */
    public function avatarVersion(): ?string
    {
        return $this->avatar_path ? pathinfo($this->avatar_path, PATHINFO_FILENAME) : null;
    }

    /**
     * A signed, non-expiring link to the profile picture, or null when there is none. The link carries the picture's
     * version, so it changes whenever the picture does and stops resolving once the picture is replaced or removed.
     */
    public function avatarUrl(): ?string
    {
        if (! $this->avatar_path) {
            return null;
        }

        return URL::signedRoute('user.avatar', ['user' => $this->id, 'version' => $this->avatarVersion()]);
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'email_verification_token_expires_at' => 'datetime',
            'password' => 'hashed',
            'is_onboarded' => 'boolean',
            'account_type' => Role::class,
            'notification_preferences' => 'array',
        ];
    }

    /**
     * Email choices per notification category, filled in with defaults for categories never set.
     *
     * @return array<string, array{email: bool}>
     */
    public function notificationPreferences(): array
    {
        $saved = $this->notification_preferences ?? [];

        return collect(NotificationCategory::defaultPreferences())
            ->map(fn (array $default, string $category): array => ['email' => (bool) ($saved[$category]['email'] ?? $default['email'])])
            ->all();
    }

    public function wantsEmailFor(NotificationCategory $category): bool
    {
        return $this->notificationPreferences()[$category->value]['email'];
    }

    /** @return HasMany<AthleteProfile, $this> */
    public function athleteProfiles(): HasMany
    {
        return $this->hasMany(AthleteProfile::class, 'owner_id');
    }

    public function hasRole(Role ...$roles): bool
    {
        return in_array($this->account_type, $roles, true);
    }

    /**
     * Scouts must be vetted by an administrator before they can search or open athlete portfolios.
     */
    public function canViewTalent(): bool
    {
        if ($this->hasRole(Role::Scout)) {
            return $this->isApprovedScout();
        }

        if ($this->hasRole(Role::Coach)) {
            return $this->isLinkedCoach();
        }

        if ($this->hasRole(Role::OrgAdmin)) {
            return Organization::query()
                ->whereHas('admins', fn ($query) => $query->whereKey($this->id))
                ->whereNotNull('verified_at')
                ->exists();
        }

        return $this->hasRole(Role::SuperAdmin);
    }

    /** Registrars may browse published portfolios, but this does not grant contact or statistics permissions. */
    public function canSearchAthletes(): bool
    {
        return $this->hasRole(Role::Registrar) || $this->canViewTalent();
    }

    /** @return BelongsToMany<Organization, $this> */
    public function registrarOrganizations(): BelongsToMany
    {
        return $this->belongsToMany(Organization::class, 'organization_registrars')->withPivot('appointed_by_id')->withTimestamps();
    }

    /**
     * A registrar sets up matches only for organisations they are appointed to (at least one of the two sides).
     * An existing match keeps its saved participants for the registrars who manage it.
     */
    public function mayArrangeMatch(Organization $first, Organization $second, ?Event $event = null): bool
    {
        if ($this->hasRole(Role::SuperAdmin)) {
            return true;
        }

        if (! $this->hasRole(Role::Registrar)) {
            return false;
        }

        $participants = collect([$first->id, $second->id])->map(fn ($id): int => (int) $id)->sort()->values()->all();
        if ($event && $this->can('manage', $event)
            && $participants === collect([$event->organization_id, $event->opponent_organization_id])->map(fn ($id): int => (int) $id)->sort()->values()->all()) {
            return true;
        }

        return $this->registrarOrganizations()->whereKey($participants)->exists();
    }

    public function ownsAthleteProfiles(): bool
    {
        return $this->hasRole(...Role::profileOwners());
    }

    /**
     * A registrar may manage an athlete their organisation created, or one confirmed on their organisation's roster.
     */
    public function isRegistrarFor(AthleteProfile $athlete): bool
    {
        return $this->hasRole(Role::Registrar)
            && $this->organizationsResponsibleFor($athlete, $this->registrarOrganizations()->pluck('organizations.id'))->isNotEmpty();
    }

    /** @return BelongsToMany<Organization, $this> */
    public function coachOrganizations(): BelongsToMany
    {
        return $this->belongsToMany(Organization::class, 'organization_coaches')->withPivot(['appointed_by_id', 'title'])->withTimestamps();
    }

    /** @return HasOne<OrganizerProfile, $this> */
    public function organizerProfile(): HasOne
    {
        return $this->hasOne(OrganizerProfile::class);
    }

    /** @return HasOne<CoachProfile, $this> */
    public function coachProfile(): HasOne
    {
        return $this->hasOne(CoachProfile::class);
    }

    /**
     * Coaches only gain access once an organisation adds them to its staff.
     */
    public function isLinkedCoach(): bool
    {
        return $this->hasRole(Role::Coach) && $this->coachOrganizations()->exists();
    }

    /**
     * The ids of this coach's organisations that the athlete belongs to: empty when they do not coach the athlete.
     *
     * @return Collection<int, int>
     */
    public function coachingOrganizationIdsFor(AthleteProfile $athlete): Collection
    {
        if (! $this->hasRole(Role::Coach)) {
            return collect();
        }

        return $this->organizationsResponsibleFor($athlete, $this->coachOrganizations()->pluck('organizations.id'));
    }

    public function isCoachFor(AthleteProfile $athlete): bool
    {
        return $this->coachingOrganizationIdsFor($athlete)->isNotEmpty();
    }

    /**
     * Of the given organisations, those that manage the athlete or have them on their confirmed roster.
     *
     * @param  Collection<int, int>  $organizationIds
     * @return Collection<int, int>
     */
    private function organizationsResponsibleFor(AthleteProfile $athlete, Collection $organizationIds): Collection
    {
        if ($organizationIds->isEmpty()) {
            return collect();
        }

        $rostered = OrganizationRosterEntry::query()
            ->where('athlete_profile_id', $athlete->id)
            ->whereIn('organization_id', $organizationIds)
            ->where('status', RosterStatus::Confirmed)
            ->pluck('organization_id');

        return $organizationIds
            ->filter(fn (int $id): bool => $id === (int) $athlete->managed_by_organization_id || $rostered->contains($id))
            ->values();
    }

    /** @return HasOne<ScoutApplication, $this> */
    public function scoutApplication(): HasOne
    {
        return $this->hasOne(ScoutApplication::class);
    }

    public function isApprovedScout(): bool
    {
        return $this->hasRole(Role::Scout) && (bool) $this->scoutApplication?->isApproved();
    }

    /**
     * Apply the role a user picked during onboarding without ever replacing a role an administrator granted.
     */
    public function assignSelfSelectedRole(Role $role): void
    {
        if ($this->account_type !== null && ! $this->account_type->isSelfAssignable()) {
            return;
        }

        $this->account_type = $role;
    }

    /** @param string $token */
    public function sendPasswordResetNotification($token): void
    {
        $this->notify(new ResetPasswordNotification($token));
    }
}
