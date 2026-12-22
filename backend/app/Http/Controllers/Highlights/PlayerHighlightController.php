<?php

namespace App\Http\Controllers\Highlights;

use App\Enums\HighlightStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\SaveAthleteDraftRequest;
use App\Http\Resources\Highlights\PlayerHighlightResource;
use App\Models\AthleteProfile;
use App\Models\Event;
use App\Models\PlayerHighlight;
use App\Services\Notifications\Notifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Video highlights on a portfolio. The family adds clips straight away; the athlete's coaches and registrars suggest
 * clips that only show once the family approves. Everyone who can see the portfolio sees the approved clips.
 */
class PlayerHighlightController extends Controller
{
    public const MAX_PER_ATHLETE = 30;

    public function __construct(private readonly Notifier $notifier) {}

    public function library(Request $request): AnonymousResourceCollection
    {
        abort_unless($request->user()->canViewTalent(), 403);
        $filters = $request->validate([
            'sport' => ['nullable', Rule::in(array_keys(SaveAthleteDraftRequest::POSITIONS))],
            'category' => ['nullable', Rule::in(PlayerHighlight::CATEGORIES)],
            'position' => ['nullable', 'string', 'max:20'],
            'competition' => ['nullable', 'string', 'max:120'],
            'athlete' => ['nullable', 'string', 'max:120'],
        ]);

        return PlayerHighlightResource::collection(PlayerHighlight::query()
            ->where('status', HighlightStatus::Published)
            ->whereHas('athleteProfile', fn ($query) => $query->published()
                ->when($filters['athlete'] ?? null, fn ($athletes, $slug) => $athletes->where('slug', $slug)))
            ->when($filters['sport'] ?? null, fn ($query, $sport) => $query->where('sport', $sport))
            ->when($filters['category'] ?? null, fn ($query, $category) => $query->where('category', $category))
            ->when($filters['position'] ?? null, fn ($query, $position) => $query->where('position', $position))
            ->when($filters['competition'] ?? null, fn ($query, $slug) => $query->whereHas('event', fn ($events) => $events
                ->publicMatches()->whereHas('competitionSeason.competition', fn ($competitions) => $competitions->where('slug', $slug))))
            ->with(['addedBy', 'athleteProfile', 'event.gameBoard', 'event.competitionSeason.competition'])
            ->latest()->latest('id')->paginate(18));
    }

    public function matches(Request $request, AthleteProfile $athlete): JsonResponse
    {
        $user = $request->user();
        abort_unless($this->owns($user->id, $athlete) || $user->isCoachFor($athlete) || $user->isRegistrarFor($athlete), 403);
        $matches = Event::query()->publicMatches()
            ->whereHas('lineupEntries', fn ($query) => $query->where('athlete_profile_id', $athlete->id))
            ->whereHas('gameBoard', fn ($query) => $query->final())
            ->with('gameBoard')->latest('starts_at')->limit(50)->get();

        return response()->json(['data' => $matches->map(fn (Event $match): array => [
            'id' => (string) $match->id,
            'title' => $match->title,
            'sport' => $match->sport,
            'date' => $match->starts_at?->toDateString(),
            'actions' => collect($match->gameBoard->action_log ?? [])
                ->filter(fn (array $play): bool => (int) ($play['athleteId'] ?? 0) === $athlete->id)
                ->map(fn (array $play): array => ['id' => $play['id'], 'type' => $play['action'], 'period' => $play['period'] ?? 1, 'secondsRemaining' => $play['secondsRemaining'] ?? null])
                ->values(),
        ])]);
    }

    public function index(Request $request, AthleteProfile $athlete): AnonymousResourceCollection
    {
        Gate::authorize('view', $athlete);
        $user = $request->user();
        $owner = $this->owns($user->id, $athlete);

        $highlights = $athlete->highlights()
            ->when(! $owner, fn ($query) => $query->where(fn ($visible) => $visible
                ->where('status', HighlightStatus::Published)
                ->orWhere('added_by_id', $user->id)))
            ->with(['addedBy', 'event.gameBoard', 'event.competitionSeason.competition', 'athleteProfile'])
            ->get();

        return PlayerHighlightResource::collection($highlights)->additional(['meta' => [
            'canAdd' => $owner || $user->isCoachFor($athlete) || $user->isRegistrarFor($athlete),
            'canDecide' => $owner,
        ]]);
    }

    public function store(Request $request, AthleteProfile $athlete): JsonResponse
    {
        $user = $request->user();
        $owner = $this->owns($user->id, $athlete);
        abort_unless($owner || $user->isCoachFor($athlete) || $user->isRegistrarFor($athlete), 403, 'Only the family, coaches and registrars add highlights.');
        if (! $owner && $athlete->isAwaitingOwner()) {
            throw ValidationException::withMessages(['url' => 'The family must claim this profile before others add highlights, so they can approve them.']);
        }

        $validated = $request->validate([
            'url' => ['required', 'string', 'max:300'],
            'title' => ['required', 'string', 'min:3', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'sport' => ['required', Rule::in($athlete->sports()->pluck('sport')->all())],
            'event_id' => ['nullable', 'integer', Rule::exists('events', 'id')],
            'category' => ['nullable', Rule::in(PlayerHighlight::CATEGORIES)],
            'position' => ['nullable', 'string', 'max:20'],
            'start_seconds' => ['nullable', 'integer', 'min:0', 'max:86400'],
            'action_id' => ['nullable', 'uuid'],
        ], ['sport.in' => 'Choose one of the athlete’s sports.']);
        $video = PlayerHighlight::parseUrl($validated['url']);
        if ($video === null) {
            throw ValidationException::withMessages(['url' => 'Paste a YouTube or Vimeo link that starts with https://.']);
        }
        if (isset($validated['position']) && ! in_array($validated['position'], SaveAthleteDraftRequest::POSITIONS[$validated['sport']] ?? [], true)) {
            throw ValidationException::withMessages(['position' => 'Choose a position in this sport.']);
        }
        $match = isset($validated['event_id']) ? Event::query()->publicMatches()->with('gameBoard')
            ->where('sport', $validated['sport'])
            ->whereHas('lineupEntries', fn ($query) => $query->where('athlete_profile_id', $athlete->id))
            ->find($validated['event_id']) : null;
        if (isset($validated['event_id']) && ! $match) {
            throw ValidationException::withMessages(['event_id' => 'Choose a public match in this sport with the athlete in its lineup.']);
        }
        $action = $validated['action_id'] ?? null;
        if (($validated['category'] ?? null) === 'VERIFIED' || $action !== null) {
            $play = collect($match?->gameBoard?->action_log ?? [])->firstWhere('id', $action);
            if (! $match?->gameBoard?->isFinal() || ! $play || (int) ($play['athleteId'] ?? 0) !== $athlete->id) {
                throw ValidationException::withMessages(['action_id' => 'Choose a recorded play by this athlete from a finalized match.']);
            }
        }
        if ($athlete->highlights()->count() >= self::MAX_PER_ATHLETE) {
            throw ValidationException::withMessages(['url' => 'A portfolio holds up to '.self::MAX_PER_ATHLETE.' highlights. Remove one first.']);
        }

        $highlight = $athlete->highlights()->create([
            ...collect($validated)->except('url')->all(),
            ...$video,
            'start_seconds' => $validated['start_seconds'] ?? $video['start_seconds'],
            'added_by_id' => $user->id,
            'status' => $owner ? HighlightStatus::Published : HighlightStatus::AwaitingFamily,
            'decided_at' => $owner ? now() : null,
        ]);
        $highlight->load(['addedBy', 'event.gameBoard', 'event.competitionSeason.competition', 'athleteProfile.owner']);
        if (! $owner) {
            $this->notifier->highlightAwaitingApproval($highlight);
        }

        return (new PlayerHighlightResource($highlight))->response()->setStatusCode(201);
    }

    public function approve(Request $request, PlayerHighlight $highlight): PlayerHighlightResource
    {
        return $this->decide($request, $highlight, HighlightStatus::Published);
    }

    public function reject(Request $request, PlayerHighlight $highlight): PlayerHighlightResource
    {
        return $this->decide($request, $highlight, HighlightStatus::Rejected);
    }

    public function destroy(Request $request, PlayerHighlight $highlight): Response
    {
        abort_unless($this->owns($request->user()->id, $highlight->athleteProfile) || $highlight->added_by_id === $request->user()->id, 403, 'Only the family or whoever added a highlight can remove it.');
        $highlight->delete();

        return response()->noContent();
    }

    private function decide(Request $request, PlayerHighlight $highlight, HighlightStatus $status): PlayerHighlightResource
    {
        abort_unless($this->owns($request->user()->id, $highlight->athleteProfile), 403, 'Only the athlete’s family approves highlights.');
        abort_unless($highlight->status === HighlightStatus::AwaitingFamily, 422, 'This highlight has already been decided.');
        $highlight->update(['status' => $status, 'decided_at' => now()]);

        return new PlayerHighlightResource($highlight->load(['addedBy', 'event.gameBoard', 'event.competitionSeason.competition', 'athleteProfile']));
    }

    private function owns(int $userId, AthleteProfile $athlete): bool
    {
        return $athlete->owner_id === $userId && $athlete->owner_confirmed_at !== null;
    }
}
