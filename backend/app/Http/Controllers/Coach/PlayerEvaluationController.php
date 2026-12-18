<?php

namespace App\Http\Controllers\Coach;

use App\Http\Controllers\Controller;
use App\Http\Requests\Coach\SavePlayerEvaluationRequest;
use App\Http\Resources\Coach\PlayerEvaluationResource;
use App\Models\AthleteProfile;
use App\Models\PlayerEvaluation;
use App\Services\Notifications\Notifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

/**
 * Coaches evaluate their own athletes. The family, the athlete's coaches and registrars read every evaluation; scouts
 * and clubs only read the ones a coach chose to share, and only for published athletes.
 */
class PlayerEvaluationController extends Controller
{
    public function __construct(private readonly Notifier $notifier) {}

    public function index(Request $request, AthleteProfile $athlete): AnonymousResourceCollection
    {
        Gate::authorize('viewEvaluations', $athlete);
        $user = $request->user();
        $everything = $user->can('viewCoachNotes', $athlete);

        $evaluations = $athlete->evaluations()
            ->when(! $everything, fn ($query) => $query->where('shared_with_scouts', true))
            ->when($request->filled('sport'), fn ($query) => $query->where('sport', $request->string('sport')))
            ->with(['author', 'organization', 'event'])
            ->limit(50)
            ->get();

        return PlayerEvaluationResource::collection($evaluations)
            ->additional(['meta' => ['canWrite' => $user->can('addCoachNote', $athlete)]]);
    }

    public function store(SavePlayerEvaluationRequest $request, AthleteProfile $athlete): JsonResponse
    {
        Gate::authorize('addCoachNote', $athlete);
        $validated = $request->validated();

        $evaluation = $athlete->evaluations()->create([
            ...$validated,
            'organization_id' => $request->user()->coachingOrganizationIdsFor($athlete)->first(),
            'author_id' => $request->user()->id,
            'overall' => PlayerEvaluation::overallOf($validated['ratings']),
        ]);

        $evaluation->load(['author', 'organization', 'event', 'athleteProfile.owner']);
        $this->notifier->playerEvaluated($evaluation);

        return (new PlayerEvaluationResource($evaluation))->response()->setStatusCode(201);
    }

    /** Authors correct their own evaluations while they still coach the athlete. */
    public function update(SavePlayerEvaluationRequest $request, PlayerEvaluation $evaluation): PlayerEvaluationResource
    {
        $this->authorizeAuthor($request, $evaluation);
        $validated = $request->validated();
        if (isset($validated['ratings'])) {
            $validated['overall'] = PlayerEvaluation::overallOf($validated['ratings']);
        }

        $evaluation->update($validated);

        return new PlayerEvaluationResource($evaluation->load(['author', 'organization', 'event']));
    }

    public function destroy(Request $request, PlayerEvaluation $evaluation): Response
    {
        abort_unless($evaluation->author_id === $request->user()->id, 403, 'You can only delete your own evaluations.');

        $evaluation->delete();

        return response()->noContent();
    }

    private function authorizeAuthor(Request $request, PlayerEvaluation $evaluation): void
    {
        abort_unless(
            $evaluation->author_id === $request->user()->id && $request->user()->isCoachFor($evaluation->athleteProfile),
            403,
            'You can only change your own evaluations of athletes you coach.',
        );
    }
}
