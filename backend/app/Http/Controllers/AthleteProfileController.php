<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use App\Http\Requests\SaveAthleteDraftRequest;
use App\Http\Resources\AthleteProfileResource;
use App\Models\AthleteProfile;
use App\Services\Athletes\AthleteProfileService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class AthleteProfileController extends Controller
{
    public function __construct(
        private readonly AthleteProfileService $athleteProfileService,
    ) {}

    /**
     * The athlete profiles the signed-in parent, guardian or adult athlete owns.
     */
    public function mine(Request $request): AnonymousResourceCollection
    {
        $profiles = $request->user()->athleteProfiles()
            ->whereNotNull('owner_confirmed_at')
            ->with(['sports', 'milestones'])
            ->latest('id')
            ->get();

        return AthleteProfileResource::collection($profiles);
    }

    public function store(SaveAthleteDraftRequest $request): JsonResponse
    {
        if ($request->user()->hasRole(Role::Athlete) && $request->user()->athleteProfiles()->exists()) {
            throw ValidationException::withMessages(['firstName' => 'An athlete account manages one profile: your own.']);
        }

        Gate::authorize('create', AthleteProfile::class);

        $profile = $this->athleteProfileService->publish($request->user(), $request->validated());

        return (new AthleteProfileResource($profile))
            ->response()
            ->setStatusCode(201)
            ->header('Cache-Control', 'private, no-store');
    }

    public function show(Request $request, AthleteProfile $athlete): JsonResponse
    {
        Gate::authorize('view', $athlete);
        $viewer = $request->user();
        if ($athlete->isPublished() && $viewer->id !== $athlete->owner_id
            && $viewer->hasRole(Role::Scout) && $viewer->canViewTalent()) {
            DB::table('profile_views')->insertOrIgnore([
                'athlete_profile_id' => $athlete->id,
                'viewer_id' => $viewer->id,
                'viewed_on' => today(AthleteProfile::TIMEZONE)->toDateString(),
            ]);
        }

        $athlete->load(['sports', 'milestones', 'owner']);

        return (new AthleteProfileResource($athlete))
            ->response()
            ->header('Cache-Control', 'private, no-store');
    }

    public function update(SaveAthleteDraftRequest $request, AthleteProfile $athlete): JsonResponse
    {
        Gate::authorize('update', $athlete);

        $profile = $this->athleteProfileService->update($athlete, $request->validated(), $request->user());

        return (new AthleteProfileResource($profile))
            ->response()
            ->header('Cache-Control', 'private, no-store');
    }

    public function destroy(AthleteProfile $athlete): Response
    {
        Gate::authorize('delete', $athlete);

        $athlete->delete();

        return response()->noContent();
    }
}
