<?php

namespace App\Services\Athletes;

use App\Enums\RosterInitiator;
use App\Enums\RosterStatus;
use App\Models\AthleteProfile;
use App\Models\AthleteRecordChange;
use App\Models\Organization;
use App\Models\OrganizationRosterEntry;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Turns a validated athlete payload (the camelCase shape of SaveAthleteDraftRequest) into stored profile rows, and
 * records every creation and change in the athlete's history.
 *
 * Athlete owners enter their profile and sport details. Registrars manage roster records and milestones but cannot
 * override an athlete's physical or sport details.
 *
 * @phpstan-type AthletePayload array{
 *     firstName: string,
 *     lastName: string,
 *     dateOfBirth: string,
 *     gender: string,
 *     location: array{province: string, district: string, sector?: string|null, cell?: string|null, village?: string|null},
 *     bio?: string|null,
 *     sports: list<array{sport: string, isPrimary: bool, position?: string|null, dominantSide?: string|null, yearsPlaying?: int|null, style?: string|null}>,
 *     milestones?: list<array{title: string, sport: string, achievedOn: string, source?: string|null}>,
 *     guardianRelationship?: string|null,
 * }
 */
class AthleteProfileService
{
    /**
     * Publish a new profile owned by the user and clear their private draft.
     *
     * @param  AthletePayload  $payload
     */
    public function publish(User $owner, array $payload): AthleteProfile
    {
        return DB::transaction(function () use ($owner, $payload): AthleteProfile {
            $profile = new AthleteProfile;
            $profile->owner()->associate($owner);
            $profile->slug = $this->uniqueSlug($payload['firstName'], $payload['lastName']);
            $profile->published_at = now();
            $profile->owner_confirmed_at = now();

            $this->fill($profile, $payload);

            DB::table('athlete_drafts')->where('user_id', $owner->id)->delete();
            $this->record($profile, $owner, AthleteRecordChange::ACTION_CREATED, $this->snapshot($profile));

            return $profile;
        });
    }

    /**
     * An owner's edit. The owner can update sport details, while registrar-managed milestones remain intact.
     *
     * @param  AthletePayload  $payload
     */
    public function update(AthleteProfile $profile, array $payload, ?User $actor = null): AthleteProfile
    {
        return DB::transaction(function () use ($profile, $payload, $actor): AthleteProfile {
            $before = $this->snapshot($profile->loadMissing(['sports', 'milestones']));
            $this->fill($profile, $payload, keepMilestones: true);
            $this->recordDifference($profile, $actor, $before);

            return $profile;
        });
    }

    /**
     * A registrar enters an athlete for their organisation. The profile stays unpublished until the family confirms it.
     *
     * @param  AthletePayload  $payload
     */
    public function createForOrganization(User $registrar, Organization $organization, array $payload, string $ownerEmail): AthleteProfile
    {
        return DB::transaction(function () use ($registrar, $organization, $payload, $ownerEmail): AthleteProfile {
            $email = Str::lower(trim($ownerEmail));

            $profile = new AthleteProfile;
            $profile->slug = $this->uniqueSlug($payload['firstName'], $payload['lastName']);
            $profile->owner_email = $email;
            $profile->owner_id = $this->verifiedUserIdFor($email);
            $profile->managed_by_organization_id = $organization->id;
            $profile->created_by_id = $registrar->id;

            $this->fill($profile, $payload);
            $profile->milestones()->whereNull('published_at')->update(['verified_at' => now()]);
            $profile->load(['sports', 'milestones']);

            $this->record($profile, $registrar, AthleteRecordChange::ACTION_CREATED, $this->snapshot($profile));

            return $profile;
        });
    }

    /**
     * A registrar corrects an athlete they manage: every detail, including sport details and milestones.
     *
     * @param  AthletePayload  $payload
     */
    public function updateByRegistrar(AthleteProfile $profile, User $registrar, array $payload, ?string $ownerEmail = null): AthleteProfile
    {
        return DB::transaction(function () use ($profile, $registrar, $payload, $ownerEmail): AthleteProfile {
            $before = $this->snapshot($profile->loadMissing(['sports', 'milestones']));

            if ($ownerEmail !== null && $profile->isAwaitingOwner()) {
                $email = Str::lower(trim($ownerEmail));
                $profile->owner_email = $email;
                $profile->owner_id = $this->verifiedUserIdFor($email);
            }

            $this->fill($profile, $payload, keepSportDetails: true);
            $profile->milestones()->whereNull('published_at')->update(['verified_at' => now()]);
            $profile->load(['sports', 'milestones']);

            $this->recordDifference($profile, $registrar, $before);

            return $profile;
        });
    }

    /**
     * The family takes ownership of a profile a registrar entered, optionally publishing it, and the athlete is listed
     * on the managing organisation's roster.
     */
    public function confirmOwnership(AthleteProfile $profile, User $owner, bool $publish, ?string $guardianRelationship): AthleteProfile
    {
        return DB::transaction(function () use ($profile, $owner, $publish, $guardianRelationship): AthleteProfile {
            $profile->owner()->associate($owner);
            $profile->owner_confirmed_at = now();
            $profile->guardian_relationship = $profile->isMinor() ? $guardianRelationship : null;

            if ($publish) {
                $profile->published_at = now();
            }

            $profile->save();

            if ($profile->managed_by_organization_id) {
                $entry = OrganizationRosterEntry::firstOrNew([
                    'organization_id' => $profile->managed_by_organization_id,
                    'athlete_profile_id' => $profile->id,
                ]);
                $entry->forceFill([
                    'status' => RosterStatus::Confirmed,
                    'initiated_by' => RosterInitiator::Organization,
                    'invited_by_id' => $profile->created_by_id,
                    'responded_at' => now(),
                ])->save();
            }

            $this->record($profile, $owner, AthleteRecordChange::ACTION_CONFIRMED, ['published' => $publish]);

            return $profile->load(['sports', 'milestones']);
        });
    }

    private function verifiedUserIdFor(string $email): ?int
    {
        return User::query()
            ->whereRaw('lower(email) = ?', [$email])
            ->whereNotNull('email_verified_at')
            ->value('id');
    }

    /**
     * @param  AthletePayload  $payload
     */
    private function fill(AthleteProfile $profile, array $payload, bool $keepSportDetails = false, bool $keepMilestones = false): void
    {
        $location = $payload['location'];

        $profile->fill([
            'first_name' => $payload['firstName'],
            'last_name' => $payload['lastName'],
            'date_of_birth' => $payload['dateOfBirth'],
            'gender' => $payload['gender'],
            'province' => $location['province'],
            'district' => $location['district'],
            'sector' => $location['sector'] ?? null,
            'cell' => $location['cell'] ?? null,
            'village' => $location['village'] ?? null,
            'bio' => $payload['bio'] ?? null,
        ]);
        if (array_key_exists('heightCm', $payload)) {
            $profile->height_cm = $payload['heightCm'];
        }
        if (array_key_exists('weightKg', $payload)) {
            $profile->weight_kg = $payload['weightKg'];
        }

        if (array_key_exists('guardianRelationship', $payload) || ! $profile->exists) {
            $profile->guardian_relationship = $payload['guardianRelationship'] ?? null;
        }

        if ($profile->exists && $profile->isDirty('date_of_birth')) {
            $profile->verified_at = null;
        }

        $profile->save();

        $existing = $keepSportDetails ? $profile->sports()->get()->keyBy('sport') : collect();

        $profile->sports()->delete();
        $profile->sports()->createMany(array_map(function (array $sport) use ($existing, $keepSportDetails): array {
            $kept = $keepSportDetails ? $existing->get($sport['sport']) : null;

            return [
                'sport' => $sport['sport'],
                'is_primary' => $sport['isPrimary'],
                'position' => $sport['position'] ?? $kept?->position,
                'dominant_side' => $sport['dominantSide'] ?? $kept?->dominant_side,
                'years_playing' => $sport['yearsPlaying'] ?? $kept?->years_playing,
                'style' => $sport['style'] ?? $kept?->style,
            ];
        }, $payload['sports']));

        if (! $keepMilestones) {
            $profile->milestones()->whereNull('published_at')->delete();
            $profile->milestones()->createMany(array_map(fn (array $milestone): array => [
                'title' => $milestone['title'],
                'sport' => $milestone['sport'],
                'achieved_on' => $milestone['achievedOn'],
                'source' => $milestone['source'] ?? null,
            ], $payload['milestones'] ?? []));
        }

        $profile->load(['sports', 'milestones']);
    }

    /**
     * The fields families and scouts care about, in a shape that is easy to compare and show in the history.
     *
     * @return array<string, mixed>
     */
    private function snapshot(AthleteProfile $profile): array
    {
        return [
            'firstName' => $profile->first_name,
            'lastName' => $profile->last_name,
            'dateOfBirth' => $profile->date_of_birth?->toDateString(),
            'gender' => $profile->gender,
            'location' => implode(', ', array_filter([$profile->village, $profile->cell, $profile->sector, $profile->district, $profile->province])),
            'bio' => $profile->bio,
            'heightCm' => $profile->height_cm,
            'weightKg' => $profile->weight_kg,
            'sports' => $profile->sports->map(fn ($sport): string => implode(' ', array_filter([
                $sport->sport,
                $sport->position,
                $sport->dominant_side,
                $sport->style,
                $sport->years_playing !== null ? "{$sport->years_playing} years" : null,
                $sport->is_primary ? '(main)' : null,
            ])))->values()->all(),
            'milestones' => $profile->milestones->map(fn ($milestone): string => "{$milestone->title} ({$milestone->achieved_on?->toDateString()})")->values()->all(),
        ];
    }

    /**
     * @param  array<string, mixed>  $before
     */
    private function recordDifference(AthleteProfile $profile, ?User $actor, array $before): void
    {
        $changes = [];

        foreach ($this->snapshot($profile) as $field => $value) {
            if (($before[$field] ?? null) !== $value) {
                $changes[$field] = ['from' => $before[$field] ?? null, 'to' => $value];
            }
        }

        if ($changes !== []) {
            $this->record($profile, $actor, AthleteRecordChange::ACTION_UPDATED, $changes);
        }
    }

    /**
     * @param  array<string, mixed>  $changes
     */
    private function record(AthleteProfile $profile, ?User $actor, string $action, array $changes): void
    {
        AthleteRecordChange::create([
            'athlete_profile_id' => $profile->id,
            'user_id' => $actor?->id,
            'action' => $action,
            'changes' => $changes,
        ]);
    }

    /**
     * A readable slug with a random suffix, so profile URLs cannot be guessed by counting.
     */
    private function uniqueSlug(string $firstName, string $lastName): string
    {
        $base = Str::limit(Str::slug("{$firstName} {$lastName}"), 100, '') ?: 'athlete';

        do {
            $slug = $base.'-'.Str::lower(Str::random(6));
        } while (AthleteProfile::where('slug', $slug)->exists());

        return $slug;
    }
}
