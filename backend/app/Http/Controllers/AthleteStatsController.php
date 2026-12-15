<?php

namespace App\Http\Controllers;

use App\Http\Requests\SaveAthleteStatsRequest;
use App\Http\Resources\AthleteStatLineResource;
use App\Models\AthleteProfile;
use App\Models\AthleteStatLine;
use App\Models\Organization;
use App\Models\User;
use App\Services\Rankings\RankingService;
use App\Services\Rankings\SportStatistics;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

class AthleteStatsController extends Controller
{
    public function __construct(
        private readonly RankingService $rankingService,
    ) {}

    /**
     * Every season of statistics for the athlete, newest first, each with its current rank when it counts.
     */
    public function index(Request $request, AthleteProfile $athlete): AnonymousResourceCollection
    {
        Gate::authorize('viewAny', [AthleteStatLine::class, $athlete]);

        $lines = $athlete->statLines()
            ->with('organization')
            ->orderByDesc('season')
            ->orderBy('sport')
            ->get()
            ->each(fn (AthleteStatLine $line) => $line->setAttribute('rank_summary', $this->rankingService->summaryFor($athlete, $line)));

        return AthleteStatLineResource::collection($lines);
    }

    /**
     * Record or replace one season of statistics for one sport.
     */
    public function upsert(SaveAthleteStatsRequest $request, AthleteProfile $athlete): JsonResponse
    {
        $validated = $request->validated();
        $sport = $validated['sport'];
        $metrics = SportStatistics::normalize($sport, $validated['metrics']);

        $season = (string) $validated['season'];
        // Registrars edit only their own line; the game-board line for the same season is rebuilt from match boards.
        $line = $athlete->statLines()->where('sport', $sport)->where('season', $season)->where('source', AthleteStatLine::SOURCE_MANUAL)->first()
            ?? (new AthleteStatLine)->forceFill(['athlete_profile_id' => $athlete->id, 'sport' => $sport, 'season' => $season, 'source' => AthleteStatLine::SOURCE_MANUAL]);
        $created = ! $line->exists;
        $line->metrics = $metrics;
        $line->rating = SportStatistics::rating($sport, $metrics);
        $line->qualified = SportStatistics::isQualified($sport, $metrics);
        $line->recorded_by_id = $request->user()->id;
        $line->organization_id = $this->organizationFor($request->user(), $athlete)?->id;
        $line->save();

        $line->load('organization');
        $line->setAttribute('rank_summary', $this->rankingService->summaryFor($athlete, $line));

        return (new AthleteStatLineResource($line))->response()->setStatusCode($created ? 201 : 200);
    }

    public function destroy(AthleteProfile $athlete, AthleteStatLine $statLine): Response
    {
        Gate::authorize('delete', $statLine);

        $statLine->delete();

        return response()->noContent();
    }

    /**
     * The registrar's organisation the record is filed under: the one managing the athlete, else the first that has
     * the athlete on its confirmed roster.
     */
    private function organizationFor(User $registrar, AthleteProfile $athlete): ?Organization
    {
        $organizations = $registrar->registrarOrganizations()->get();

        return $organizations->firstWhere('id', $athlete->managed_by_organization_id)
            ?? $organizations->first(fn (Organization $organization): bool => $organization->confirmedRosterEntries()
                ->where('athlete_profile_id', $athlete->id)
                ->exists());
    }
}
