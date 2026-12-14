<?php

namespace App\Http\Controllers\Registrar;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\EventGameBoard;
use App\Models\EventLineupEntry;
use App\Services\Rankings\BasketballGameRankingSync;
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
        $this->assertBasketballMatch($event);

        $board = EventGameBoard::query()->firstOrCreate(
            ['event_id' => $event->id],
            ['player_stats' => [], 'action_log' => []],
        );

        return response()->json(['data' => $this->payload($event, $board)]);
    }

    public function action(Request $request, Event $event): JsonResponse
    {
        Gate::authorize('manage', $event);
        $this->assertBasketballMatch($event);

        $data = $request->validate([
            'organizationSlug' => ['required', 'string', 'max:120'],
            'athleteId' => ['required', 'integer'],
            'action' => ['required', Rule::in(['POINT_1', 'POINT_2', 'POINT_3', 'REBOUND', 'ASSIST', 'STEAL', 'BLOCK', 'TURNOVER', 'FOUL'])],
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
            $stats[$key] ??= ['points' => 0, 'rebounds' => 0, 'assists' => 0, 'steals' => 0, 'blocks' => 0, 'turnovers' => 0, 'fouls' => 0];
            $action = $data['action'];
            $points = match ($action) {
                'POINT_1' => 1, 'POINT_2' => 2, 'POINT_3' => 3, default => 0
            };
            $stat = match ($action) {
                'POINT_1', 'POINT_2', 'POINT_3' => 'points',
                'REBOUND' => 'rebounds', 'ASSIST' => 'assists', 'STEAL' => 'steals',
                'BLOCK' => 'blocks', 'TURNOVER' => 'turnovers', 'FOUL' => 'fouls',
            };
            // Scoring actions add their actual point value to the player's total. The team scoreboard
            // already used $points, which is why its score was correct while player points were not.
            $stats[$key][$stat] += $stat === 'points' ? $points : 1;

            if ($points > 0) {
                $isHome = $lineup->organization_id === $event->organization_id;
                $scoreColumn = $isHome ? 'home_score' : 'away_score';
                $board->{$scoreColumn} += $points;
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

    public function clock(Request $request, Event $event): JsonResponse
    {
        Gate::authorize('manage', $event);
        $this->assertBasketballMatch($event);
        $data = $request->validate([
            'period' => ['required', 'integer', 'between:1,4'],
            'secondsRemaining' => ['required', 'integer', 'between:0,600'],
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
            $board->save();

            if ($data['status'] === 'FINAL') {
                app(BasketballGameRankingSync::class)->sync($request->user()->id);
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

    private function assertBasketballMatch(Event $event): void
    {
        abort_unless($event->type === 'MATCH' && $event->sport === 'BASKETBALL', 422, 'This game board is only available for basketball matches.');
        abort_unless($event->started_at !== null, 409, 'Start the match before opening its game board.');
        abort_if($event->isCancelled(), 409, 'A cancelled match cannot be recorded.');
    }
}
