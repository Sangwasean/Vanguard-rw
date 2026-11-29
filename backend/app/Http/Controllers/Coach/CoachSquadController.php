<?php

namespace App\Http\Controllers\Coach;

use App\Enums\RosterStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\AthleteProfileResource;
use App\Models\AthleteProfile;
use App\Models\Organization;
use App\Models\OrganizationRosterEntry;
use App\Services\Rankings\RankingService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * A coach's clubs and the athletes in each: the ones the club manages and the ones confirmed on its roster.
 */
class CoachSquadController extends Controller
{
    public function __construct(private readonly RankingService $rankingService) {}

    public function __invoke(Request $request): JsonResponse
    {
        $organizations = $request->user()->coachOrganizations()->orderBy('name')->get();

        $athletes = AthleteProfile::query()
            ->where(function (Builder $query) use ($organizations): void {
                $query->whereIn('managed_by_organization_id', $organizations->modelKeys())
                    ->orWhereIn('id', OrganizationRosterEntry::query()
                        ->select('athlete_profile_id')
                        ->whereIn('organization_id', $organizations->modelKeys())
                        ->where('status', RosterStatus::Confirmed));
            })
            ->with(['sports', 'milestones'])
            ->withCount('coachNotes')
            ->orderBy('first_name')
            ->get();

        $bestRanks = $this->rankingService->bestRanksFor($athletes);
        $athletes->each(fn (AthleteProfile $athlete) => $athlete->setAttribute('best_rank', $bestRanks[$athlete->id] ?? null));

        $rostered = OrganizationRosterEntry::query()
            ->whereIn('organization_id', $organizations->modelKeys())
            ->where('status', RosterStatus::Confirmed)
            ->get(['organization_id', 'athlete_profile_id'])
            ->groupBy('organization_id');

        return response()->json([
            'data' => $organizations->map(function (Organization $organization) use ($athletes, $rostered, $request): array {
                $ids = ($rostered[$organization->id] ?? collect())->pluck('athlete_profile_id');
                $squad = $athletes->filter(fn (AthleteProfile $athlete): bool => (int) $athlete->managed_by_organization_id === $organization->id || $ids->contains($athlete->id));

                return [
                    'organization' => [
                        'slug' => $organization->slug,
                        'name' => $organization->name,
                        'type' => $organization->type->value,
                        'district' => $organization->district,
                        'sports' => $organization->sports,
                    ],
                    'title' => $organization->pivot->title,
                    'athletes' => $squad->values()->map(fn (AthleteProfile $athlete): array => [
                        ...(new AthleteProfileResource($athlete))->toArray($request),
                        'coachNoteCount' => $athlete->coach_notes_count,
                    ])->all(),
                ];
            })->values(),
        ])->header('Cache-Control', 'private, no-store');
    }
}
