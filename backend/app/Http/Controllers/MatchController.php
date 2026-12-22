<?php

namespace App\Http\Controllers;

use App\Enums\HighlightStatus;
use App\Http\Requests\SaveAthleteDraftRequest;
use App\Http\Resources\MatchResource;
use App\Models\Event;
use App\Models\EventGameBoard;
use App\Models\PlayerHighlight;
use App\Services\GameBoards\GameBoardPresenter;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

/**
 * The platform-wide matches section: fixtures that have not started, matches being played and final results with
 * their box scores. Every signed-in member can read public matches.
 */
class MatchController extends Controller
{
    private const PER_PAGE = 12;

    public function index(Request $request): AnonymousResourceCollection
    {
        $data = $request->validate([
            'status' => ['nullable', Rule::in(['upcoming', 'live', 'results'])],
            'sport' => ['nullable', Rule::in(array_keys(SaveAthleteDraftRequest::POSITIONS))],
            'q' => ['nullable', 'string', 'max:80'],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);
        $status = $data['status'] ?? 'upcoming';

        $matches = $this->filtered($data)
            ->when($status === 'upcoming', fn (Builder $query) => $this->upcoming($query)->orderBy('starts_at')->orderBy('id'))
            ->when($status === 'live', fn (Builder $query) => $this->live($query)->orderByDesc('started_at')->orderByDesc('id'))
            ->when($status === 'results', fn (Builder $query) => $this->results($query)
                ->orderByDesc(EventGameBoard::query()->select('finalized_at')->whereColumn('event_game_boards.event_id', 'events.id'))
                ->orderByDesc('id'))
            ->with(['organization', 'opponentOrganization', 'gameBoard'])
            ->when($status === 'results', fn (Builder $query) => $query->with('lineupEntries.athlete'))
            ->paginate(self::PER_PAGE)
            ->withQueryString();

        return MatchResource::collection($matches)->additional([
            'counts' => ['live' => $this->live($this->filtered($data))->count()],
        ]);
    }

    /** One match with its score sheet: period scores, box score and play-by-play. */
    public function show(Request $request, Event $event, GameBoardPresenter $presenter): JsonResponse
    {
        $canManage = $event->type === 'MATCH' && $request->user()->can('manage', $event);
        abort_unless($event->isPublicMatch() || $canManage, 404);

        $event->load(['organization', 'opponentOrganization', 'gameBoard', 'lineupEntries.athlete', 'lineupEntries.organization']);
        $board = $event->gameBoard;
        $clips = $event->isPublicMatch() && $board?->isFinal() && $request->user()->canViewTalent()
            ? PlayerHighlight::query()->where('event_id', $event->id)->where('status', HighlightStatus::Published)
                ->whereIn('action_id', collect($board->action_log ?? [])->pluck('id')->filter())
                ->whereHas('athleteProfile', fn ($athletes) => $athletes->published())
                ->orderBy('id')->get()->groupBy('action_id')
                ->map(fn ($items) => $items->map(fn (PlayerHighlight $clip): array => [
                    'id' => (string) $clip->id, 'title' => $clip->title, 'embedUrl' => $clip->embedUrl(),
                ]))
            : collect();

        return response()->json([
            'data' => [
                ...(new MatchResource($event))->resolve($request),
                'description' => $event->description,
                'board' => $board ? $presenter->present($event, $board) : null,
                'playClips' => (object) $clips->all(),
            ],
        ])->header('Cache-Control', 'private, no-store');
    }

    /**
     * @param  array{sport?: string|null, q?: string|null}  $data
     * @return Builder<Event>
     */
    private function filtered(array $data): Builder
    {
        return Event::query()
            ->publicMatches()
            ->when($data['sport'] ?? null, fn (Builder $query, string $sport) => $query->where('sport', $sport))
            ->when(trim((string) ($data['q'] ?? '')), fn (Builder $query, string $search) => $query->where(
                fn (Builder $match) => $match->whereLike('title', "%{$search}%")
                    ->orWhereHas('organization', fn (Builder $team) => $team->whereLike('name', "%{$search}%"))
                    ->orWhereHas('opponentOrganization', fn (Builder $team) => $team->whereLike('name', "%{$search}%")),
            ));
    }

    /**
     * Not started yet and not past its scheduled end.
     *
     * @param  Builder<Event>  $query
     * @return Builder<Event>
     */
    private function upcoming(Builder $query): Builder
    {
        return $query->whereNull('started_at')->where('ends_at', '>=', now());
    }

    /**
     * Started, with a game board the registrars have not ended yet.
     *
     * @param  Builder<Event>  $query
     * @return Builder<Event>
     */
    private function live(Builder $query): Builder
    {
        return $query->whereNotNull('started_at')
            ->whereHas('gameBoard', fn (Builder $board) => $board->where('status', '!=', EventGameBoard::STATUS_FINAL));
    }

    /**
     * @param  Builder<Event>  $query
     * @return Builder<Event>
     */
    private function results(Builder $query): Builder
    {
        return $query->whereHas('gameBoard', fn (Builder $board) => $board->final());
    }
}
