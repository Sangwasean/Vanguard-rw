<?php

namespace App\Http\Controllers\Coach;

use App\Http\Controllers\Controller;
use App\Http\Requests\Coach\SavePlayerEvaluationRequest;
use App\Http\Resources\Coach\PlayerEvaluationResource;
use App\Models\AthleteProfile;
use App\Models\PlayerEvaluation;
use App\Models\ScoutingReport;
use App\Services\GameBoards\GameLog;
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

    public function profile(Request $request, AthleteProfile $athlete): JsonResponse
    {
        Gate::authorize('viewEvaluations', $athlete);
        $sport = $request->validate(['sport' => ['required', 'string', 'max:20']])['sport'];
        $position = $athlete->sports()->where('sport', $sport)->firstOrFail()->position;
        $user = $request->user();
        $since = now()->subMonths(6);
        $games = GameLog::games($sport, [$athlete->id], $since)
            ->filter(fn (array $game): bool => $game['entry']->event->isPublicMatch());
        $coach = $athlete->evaluations()
            ->where('sport', $sport)
            ->when(! $user->can('viewCoachNotes', $athlete), fn ($query) => $query->where('shared_with_scouts', true))
            ->latest('evaluated_on')->latest('id')->with('author')->first();
        $scout = $athlete->isPublished() && $user->canViewTalent()
            ? ScoutingReport::query()->whereBelongsTo($user, 'scout')->whereBelongsTo($athlete)
                ->where('sport', $sport)->latest('observed_on')->latest('id')->first()
            : null;

        $age = $athlete->age();
        $today = now(AthleteProfile::TIMEZONE)->startOfDay();
        $peers = filled($position) ? AthleteProfile::query()->published()->whereKeyNot($athlete->id)
            ->whereBetween('date_of_birth', [$today->copy()->subYearsNoOverflow($age + 2)->addDay()->toDateString(), $today->copy()->subYearsNoOverflow(max(0, $age - 1))->toDateString()])
            ->whereHas('sports', fn ($query) => $query->where('sport', $sport)->where('position', $position))
            ->pluck('id')->all() : [];
        $peerRatings = GameLog::games($sport, $peers, $since)
            ->filter(fn (array $game): bool => $game['entry']->event->isPublicMatch())->groupBy('athleteId')
            ->map(fn ($matches) => $matches->avg('stats.rating'))->filter(fn ($rating) => $rating !== null);

        return response()->json(['data' => [
            'position' => $position,
            'matchAverage' => $games->avg('stats.rating'),
            'matchCount' => $games->count(),
            'matches' => $games->take(12)->map(fn (array $game): array => [
                'id' => (string) $game['entry']->event_id,
                'title' => $game['entry']->event->title,
                'date' => $game['playedAt']?->toDateString(),
                'rating' => $game['stats']['rating'] ?? null,
                'stats' => $game['stats'],
                'ratingParts' => $game['ratingParts'],
            ])->values(),
            'benchmark' => $peerRatings->count() >= 5 ? ['average' => $peerRatings->avg(), 'athletes' => $peerRatings->count()] : null,
            'coach' => $coach ? [
                'author' => $coach->author ? trim("{$coach->author->first_name} {$coach->author->last_name}") : null,
                'date' => $coach->evaluated_on->toDateString(),
                'overall' => $coach->overall,
                'ratings' => $coach->ratings,
                'strengths' => $coach->strengths,
                'improvements' => $coach->areas_to_improve,
            ] : null,
            'scout' => $scout ? [
                'date' => $scout->observed_on->toDateString(),
                'overall' => $scout->averageRating(),
                'ratings' => $scout->ratings,
                'strengths' => $scout->strengths,
                'improvements' => $scout->weaknesses,
                'summary' => $scout->summary,
            ] : null,
        ]]);
    }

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
