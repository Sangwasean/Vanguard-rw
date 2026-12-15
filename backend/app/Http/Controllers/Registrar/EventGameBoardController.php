<?php

namespace App\Http\Controllers\Registrar;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\EventGameBoard;
use App\Models\EventLineupEntry;
use App\Services\Rankings\BasketballGameRankingSync;
use App\Services\Rankings\SoccerGameRankingSync;
use App\Services\Rankings\SportStatistics;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class EventGameBoardController extends Controller
{
    public function show(Event $event): JsonResponse
    {
        Gate::authorize('manage', $event);
        $this->assertSupportedMatch($event);

        $board = $event->gameBoard;
        abort_unless($board !== null, 404, 'This match does not have a game board yet.');

        return response()->json(['data' => $this->payload($event, $board)]);
    }

    public function action(Request $request, Event $event): JsonResponse
    {
        Gate::authorize('manage', $event);
        $this->assertSupportedMatch($event);

        $actions = $event->sport === 'SOCCER'
            ? ['GOAL', 'ASSIST', 'YELLOW_CARD', 'RED_CARD']
            : ['POINT_1', 'POINT_2', 'POINT_3', 'REBOUND', 'ASSIST', 'STEAL', 'BLOCK', 'TURNOVER', 'FOUL'];

        $data = $request->validate([
            'organizationSlug' => ['required', 'string', 'max:120'],
            'athleteId' => ['required', 'integer'],
            'action' => ['required', Rule::in($actions)],
        ]);

        $lineup = EventLineupEntry::query()
            ->where('event_id', $event->id)
            ->where('athlete_profile_id', $data['athleteId'])
            ->whereHas('organization', fn ($query) => $query->where('slug', $data['organizationSlug']))
            ->with(['athlete', 'organization'])
            ->firstOrFail();

        $board = DB::transaction(function () use ($event, $lineup, $data, $request): EventGameBoard {
            $board = EventGameBoard::query()->where('event_id', $event->id)->lockForUpdate()->firstOrFail();
            abort_if($board->status === 'FINAL', 409, 'A final match cannot accept more plays.');
            $stats = $board->player_stats ?? [];
            $key = (string) $lineup->athlete_profile_id;
            $stats[$key] ??= $this->emptyPlayerStats($event);
            $action = $data['action'];
            $points = $this->pointsFor($action);
            $stat = $this->statFor($action);
            $stats[$key][$stat] += $this->statIncrement($action);

            if ($points > 0) {
                $board->{$this->scoreColumn($event, $lineup->organization?->slug)} += $points;
            }

            $name = trim("{$lineup->athlete?->first_name} {$lineup->athlete?->last_name}");
            $log = $board->action_log ?? [];
            $log[] = [
                'id' => (string) str()->uuid(),
                'action' => $action,
                'points' => $points,
                'period' => $board->period,
                'secondsRemaining' => $this->remainingSeconds($board),
                'athleteId' => (string) $lineup->athlete_profile_id,
                'athleteName' => $name,
                'jerseyNumber' => $lineup->jersey_number,
                'organizationSlug' => $lineup->organization?->slug,
                'organizationName' => $lineup->organization?->name,
                'registrarName' => trim("{$request->user()->first_name} {$request->user()->last_name}"),
                'createdAt' => now()->toIso8601String(),
            ];

            $board->player_stats = $stats;
            $board->action_log = array_slice($log, -300);
            $board->save();

            return $board;
        });

        return response()->json(['data' => $this->payload($event, $board->fresh())]);
    }

    /** Removes one recorded play and reverses its stat and score change, for plays recorded by mistake. */
    public function undo(Event $event, string $actionId): JsonResponse
    {
        Gate::authorize('manage', $event);
        $this->assertSupportedMatch($event);

        $board = DB::transaction(function () use ($event, $actionId): EventGameBoard {
            $board = EventGameBoard::query()->where('event_id', $event->id)->lockForUpdate()->firstOrFail();
            abort_if($board->status === 'FINAL', 409, 'A final match cannot be changed.');

            $log = $board->action_log ?? [];
            $index = collect($log)->search(fn (array $entry): bool => ($entry['id'] ?? null) === $actionId);
            abort_if($index === false, 404, 'This play is no longer on the board.');

            $entry = $log[$index];
            $stats = $board->player_stats ?? [];
            $key = (string) $entry['athleteId'];
            $stat = $this->statFor($entry['action']);
            if (isset($stats[$key][$stat])) {
                $stats[$key][$stat] = max(0, $stats[$key][$stat] - $this->statIncrement($entry['action']));
            }

            $points = (int) ($entry['points'] ?? 0);
            if ($points > 0) {
                $column = $this->scoreColumn($event, $entry['organizationSlug'] ?? null);
                $board->{$column} = max(0, $board->{$column} - $points);
            }

            array_splice($log, $index, 1);
            $board->player_stats = $stats;
            $board->action_log = $log;
            $board->save();

            return $board;
        });

        return response()->json(['data' => $this->payload($event, $board)]);
    }

    public function clock(Request $request, Event $event): JsonResponse
    {
        Gate::authorize('manage', $event);
        $this->assertSupportedMatch($event);
        $periodCount = $this->periodCount($event);
        $periodSeconds = $this->periodSeconds($event);
        $data = $request->validate([
            'period' => ['required', 'integer', "between:1,{$periodCount}"],
            'secondsRemaining' => ['required', 'integer', "between:0,{$periodSeconds}"],
            'status' => ['required', Rule::in(['RUNNING', 'PAUSED', 'FINAL'])],
        ]);

        $board = DB::transaction(function () use ($event, $data, $request): EventGameBoard {
            $board = EventGameBoard::query()->where('event_id', $event->id)->lockForUpdate()->firstOrFail();
            if ($board->status === 'FINAL' && $data['status'] !== 'FINAL') {
                abort(409, 'A final match cannot be resumed.');
            }

            $board->period = $data['period'];
            $board->seconds_remaining = $data['secondsRemaining'];
            $board->status = $data['status'];
            $board->clock_started_at = $data['status'] === 'RUNNING' ? now() : null;
            if ($data['status'] === 'FINAL' && $event->sport === 'SOCCER') {
                $stats = $board->player_stats ?? [];
                foreach ($event->lineupEntries()->with('athlete.sports')->get() as $entry) {
                    $key = (string) $entry->athlete_profile_id;
                    $stats[$key] ??= $this->emptyPlayerStats($event);
                    $conceded = $entry->organization_id === $event->organization_id ? $board->away_score : $board->home_score;
                    $position = $entry->athlete?->sports->firstWhere('sport', 'SOCCER')?->position;
                    $stats[$key]['clean_sheets'] = $conceded === 0 && in_array($position, SportStatistics::CLEAN_SHEET_POSITIONS, true) ? 1 : 0;
                }
                $board->player_stats = $stats;
            }
            $board->save();

            if ($data['status'] === 'FINAL') {
                if ($event->sport === 'BASKETBALL') {
                    app(BasketballGameRankingSync::class)->sync($request->user()->id);
                } else {
                    app(SoccerGameRankingSync::class)->sync($request->user()->id);
                }
            }

            return $board;
        });

        return response()->json(['data' => $this->payload($event, $board)]);
    }

    private function payload(Event $event, EventGameBoard $board): array
    {
        $secondsRemaining = $this->remainingSeconds($board);
        $lineups = $event->lineupEntries()->with(['athlete', 'organization'])->get()->map(fn ($entry): array => [
            'athleteId' => (string) $entry->athlete_profile_id,
            'name' => trim("{$entry->athlete?->first_name} {$entry->athlete?->last_name}"),
            'jerseyNumber' => (int) $entry->jersey_number,
            'organizationSlug' => $entry->organization?->slug,
            'organizationName' => $entry->organization?->name,
        ])->values();

        return [
            'eventId' => (string) $event->id,
            'sport' => $event->sport,
            'home' => ['slug' => $event->organization?->slug, 'name' => $event->organization?->name ?? $event->host_name],
            'away' => ['slug' => $event->opponentOrganization?->slug, 'name' => $event->opponentOrganization?->name ?? 'Opponent'],
            'period' => (int) $board->period,
            'secondsRemaining' => $secondsRemaining,
            'status' => $board->status,
            'clockStartedAt' => $board->status === 'RUNNING' ? now()->toIso8601String() : null,
            'homeScore' => (int) $board->home_score,
            'awayScore' => (int) $board->away_score,
            'lineups' => $lineups,
            'playerStats' => $board->player_stats ?? [],
            'actions' => array_reverse($board->action_log ?? []),
        ];
    }

    private function remainingSeconds(EventGameBoard $board): int
    {
        if ($board->status !== 'RUNNING' || ! $board->clock_started_at) {
            return (int) $board->seconds_remaining;
        }

        return max(0, (int) $board->seconds_remaining - (int) Carbon::parse($board->clock_started_at)->diffInSeconds(now()));
    }

    private function assertSupportedMatch(Event $event): void
    {
        abort_unless($event->type === 'MATCH' && in_array($event->sport, ['BASKETBALL', 'SOCCER'], true), 422, 'A live game board is available only for basketball and soccer matches.');
        abort_unless($event->started_at !== null, 409, 'Start the match before opening its game board.');
        abort_if($event->isCancelled(), 409, 'A cancelled match cannot be recorded.');
    }

    private function pointsFor(string $action): int
    {
        return match ($action) {
            'POINT_1', 'GOAL' => 1, 'POINT_2' => 2, 'POINT_3' => 3, default => 0,
        };
    }

    private function statFor(string $action): string
    {
        return match ($action) {
            'POINT_1', 'POINT_2', 'POINT_3' => 'points',
            'GOAL' => 'goals',
            'REBOUND' => 'rebounds', 'ASSIST' => 'assists', 'STEAL' => 'steals',
            'BLOCK' => 'blocks', 'TURNOVER' => 'turnovers', 'FOUL' => 'fouls',
            'YELLOW_CARD' => 'yellow_cards', 'RED_CARD' => 'red_cards',
        };
    }

    /** Basketball points add their value; goals, assists, cards and other plays count once. */
    private function statIncrement(string $action): int
    {
        return $this->statFor($action) === 'points' ? $this->pointsFor($action) : 1;
    }

    private function scoreColumn(Event $event, ?string $organizationSlug): string
    {
        return $organizationSlug !== null && $organizationSlug === $event->organization?->slug ? 'home_score' : 'away_score';
    }

    private function periodCount(Event $event): int
    {
        return $event->sport === 'SOCCER' ? 2 : 4;
    }

    private function periodSeconds(Event $event): int
    {
        return EventGameBoard::PERIOD_SECONDS[$event->sport];
    }

    /** @return array<string, int> */
    private function emptyPlayerStats(Event $event): array
    {
        if ($event->sport === 'SOCCER') {
            return ['goals' => 0, 'assists' => 0, 'clean_sheets' => 0, 'yellow_cards' => 0, 'red_cards' => 0];
        }

        return ['points' => 0, 'rebounds' => 0, 'assists' => 0, 'steals' => 0, 'blocks' => 0, 'turnovers' => 0, 'fouls' => 0];
    }
}
