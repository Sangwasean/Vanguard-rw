<?php

namespace App\Http\Controllers\Scout;

use App\Http\Controllers\Controller;
use App\Http\Requests\Scout\SaveScoutingReportRequest;
use App\Http\Resources\Scout\ScoutingReportResource;
use App\Models\AthleteProfile;
use App\Models\ScoutingReport;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Validation\ValidationException;

/**
 * A scout's own scouting reports. Reports are private to the scout who wrote them.
 */
class ScoutingReportController extends Controller implements HasMiddleware
{
    /** Only approved scouts, club coaches, verified club admins and administrators recruit athletes. */
    public static function middleware(): array
    {
        return [
            new Middleware(function (Request $request, Closure $next) {
                abort_unless($request->user()?->canViewTalent(), 403, 'Only verified scouts, coaches and clubs can use the recruitment workspace.');

                return $next($request);
            }),
        ];
    }

    public function index(Request $request): AnonymousResourceCollection
    {
        $validated = $request->validate(['athlete' => ['nullable', 'integer']]);

        $reports = ScoutingReport::query()
            ->whereBelongsTo($request->user(), 'scout')
            ->whereHas('athleteProfile', fn ($athletes) => $athletes->published())
            ->when($validated['athlete'] ?? null, fn ($query, int $athlete) => $query->where('athlete_profile_id', $athlete))
            ->with(['athleteProfile.sports', 'event'])
            ->latest('observed_on')
            ->latest('id')
            ->paginate(20);

        return ScoutingReportResource::collection($reports);
    }

    public function show(Request $request, ScoutingReport $scoutingReport): ScoutingReportResource
    {
        $this->ensureOwner($request, $scoutingReport);

        return new ScoutingReportResource($scoutingReport->load(['athleteProfile.sports', 'event']));
    }

    public function store(SaveScoutingReportRequest $request): JsonResponse
    {
        $validated = $request->validated();
        if (! AthleteProfile::query()->published()->whereKey($validated['athlete_profile_id'])->exists()) {
            throw ValidationException::withMessages(['athlete_profile_id' => 'This athlete is not available.']);
        }

        $report = new ScoutingReport($validated);
        $report->scout()->associate($request->user());
        $report->save();

        return (new ScoutingReportResource($report->load(['athleteProfile.sports', 'event'])))
            ->response()
            ->setStatusCode(201);
    }

    public function update(SaveScoutingReportRequest $request, ScoutingReport $scoutingReport): ScoutingReportResource
    {
        $this->ensureOwner($request, $scoutingReport);
        $scoutingReport->update($request->validated());

        return new ScoutingReportResource($scoutingReport->load(['athleteProfile.sports', 'event']));
    }

    public function destroy(Request $request, ScoutingReport $scoutingReport): Response
    {
        $this->ensureOwner($request, $scoutingReport);
        $scoutingReport->delete();

        return response()->noContent();
    }

    /** Another scout's report is reported as missing, so its existence is not revealed. */
    private function ensureOwner(Request $request, ScoutingReport $scoutingReport): void
    {
        abort_unless($scoutingReport->user_id === $request->user()->id, 404);
    }
}
