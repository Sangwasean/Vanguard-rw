<?php

namespace App\Models;

use App\Enums\NotificationCategory;
use App\Enums\Role;
use App\Notifications\Auth\ResetPasswordNotification;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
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
#[Hidden(['password', 'email_verification_token_hash', 'email_verification_token_expires_at'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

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

        return $this->hasRole(...Role::talentViewers());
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
