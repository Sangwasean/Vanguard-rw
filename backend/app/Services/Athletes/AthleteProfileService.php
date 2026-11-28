<?php

namespace App\Services\Athletes;

use App\Models\AthleteProfile;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Turns a validated athlete payload (the camelCase shape of SaveAthleteDraftRequest) into stored profile rows.
 *
 * @phpstan-type AthletePayload array{
 *     firstName: string,
 *     lastName: string,
 *     dateOfBirth: string,
 *     gender: string,
 *     location: array{province: string, district: string, sector?: string|null, cell?: string|null, village?: string|null},
 *     bio?: string|null,
 *     sports: list<array{sport: string, isPrimary: bool, position?: string|null, dominantSide?: string|null, yearsPlaying?: int|null, style?: string|null}>,
 *     milestones: list<array{title: string, sport: string, achievedOn: string, source?: string|null}>,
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

            $this->fill($profile, $payload);

            DB::table('athlete_drafts')->where('user_id', $owner->id)->delete();

            return $profile;
        });
    }

    /**
     * Replace a profile's details, sports and milestones with the payload.
     *
     * Milestones are recreated, so any milestone verification is cleared when the owner edits the profile.
     *
     * @param  AthletePayload  $payload
     */
    public function update(AthleteProfile $profile, array $payload): AthleteProfile
    {
        return DB::transaction(function () use ($profile, $payload): AthleteProfile {
            $this->fill($profile, $payload);

            return $profile;
        });
    }

    /**
     * @param  AthletePayload  $payload
     */
    private function fill(AthleteProfile $profile, array $payload): void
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
            'guardian_relationship' => $payload['guardianRelationship'] ?? null,
        ]);

        if ($profile->exists && $profile->isDirty('date_of_birth')) {
            $profile->verified_at = null;
        }

        $profile->save();

        $profile->sports()->delete();
        $profile->sports()->createMany(array_map(fn (array $sport): array => [
            'sport' => $sport['sport'],
            'is_primary' => $sport['isPrimary'],
            'position' => $sport['position'] ?? null,
            'dominant_side' => $sport['dominantSide'] ?? null,
            'years_playing' => $sport['yearsPlaying'] ?? null,
            'style' => $sport['style'] ?? null,
        ], $payload['sports']));

        $profile->milestones()->delete();
        $profile->milestones()->createMany(array_map(fn (array $milestone): array => [
            'title' => $milestone['title'],
            'sport' => $milestone['sport'],
            'achieved_on' => $milestone['achievedOn'],
            'source' => $milestone['source'] ?? null,
        ], $payload['milestones']));

        $profile->load(['sports', 'milestones']);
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
