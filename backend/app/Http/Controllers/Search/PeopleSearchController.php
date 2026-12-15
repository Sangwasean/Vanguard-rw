<?php

namespace App\Http\Controllers\Search;

use App\Enums\Role;
use App\Enums\ScoutApplicationStatus;
use App\Http\Controllers\Controller;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * Finds coaches, scouts, event organisers and clubs by name for the top-bar search. Only people whose profile the
 * viewer could open are listed: coaches already on a club's staff and approved scouts. Emails are never searched or
 * returned, and athletes are not included: they are found through talent search, which has its own access rules.
 */
class PeopleSearchController extends Controller
{
    private const PER_GROUP = 5;

    public function __invoke(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'q' => ['required', 'string', 'min:2', 'max:80'],
        ]);
        $pattern = '%'.addcslashes(Str::lower(trim($validated['q'])), '%_\\').'%';

        $coaches = $this->peopleNamed($pattern, Role::Coach)
            ->whereHas('coachOrganizations')
            ->with(['coachOrganizations' => fn ($query) => $query->orderBy('organization_coaches.created_at')])
            ->get()
            ->map(function (User $coach): array {
                $club = $coach->coachOrganizations->first();

                return $this->person($coach, 'coach', collect([$club?->pivot?->title ?: 'Coach', $club?->name])->filter()->implode(' · '));
            });

        $scouts = $this->peopleNamed($pattern, Role::Scout)
            ->whereHas('scoutApplication', fn (Builder $query) => $query->where('status', ScoutApplicationStatus::Approved))
            ->with('scoutApplication')
            ->get()
            ->map(fn (User $scout): array => $this->person($scout, 'scout', collect(['Scout', $scout->scoutApplication->organisation])->filter()->implode(' · ')));

        $organizers = $this->peopleNamed($pattern, Role::EventOrganizer)
            ->with('organizerProfile')
            ->get()
            ->map(fn (User $organizer): array => $this->person($organizer, 'organizer', collect(['Event organiser', $organizer->organizerProfile?->organisation])->filter()->implode(' · ')));

        $clubs = Organization::query()
            ->whereRaw('lower(name) like ?', [$pattern])
            ->orderByRaw('verified_at is null')
            ->orderBy('name')
            ->limit(self::PER_GROUP)
            ->get()
            ->map(fn (Organization $organization): array => [
                'kind' => 'club',
                'id' => $organization->slug,
                'name' => $organization->name,
                'subtitle' => Str::ucfirst(Str::lower($organization->type->value)).' · '.$organization->district,
                'verified' => $organization->verified_at !== null,
            ]);

        return response()->json([
            'data' => [
                'people' => $coaches->concat($scouts)->concat($organizers)->values(),
                'clubs' => $clubs->values(),
            ],
        ]);
    }

    /**
     * @return Builder<User>
     */
    private function peopleNamed(string $pattern, Role $role): Builder
    {
        return User::query()
            ->where('account_type', $role->value)
            ->whereRaw("lower(first_name || ' ' || coalesce(last_name, '')) like ?", [$pattern])
            ->orderBy('first_name')
            ->orderBy('last_name')
            ->limit(self::PER_GROUP);
    }

    /**
     * @return array{kind: string, id: string, name: string, avatarUrl: string|null, subtitle: string}
     */
    private function person(User $user, string $kind, string $subtitle): array
    {
        return [
            'kind' => $kind,
            'id' => (string) $user->id,
            'name' => trim("{$user->first_name} {$user->last_name}"),
            'avatarUrl' => $user->avatarUrl(),
            'subtitle' => $subtitle,
        ];
    }
}
