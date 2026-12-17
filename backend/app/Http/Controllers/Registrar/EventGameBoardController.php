<?php

namespace App\Http\Controllers\Registrar;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\EventGameBoard;
use App\Models\EventLineupEntry;
use App\Services\GameBoards\GameBoardPresenter;
use App\Services\GameBoards\GameBoardRules;
use App\Services\GameBoards\Rotation;
use App\Services\Rankings\GameBoardRankingSync;
use App\Services\Rankings\SportStatistics;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/**
 * The live score sheet the match registrars keep: plays, clock and periods for every game-board sport.
 */
class EventGameBoardController extends Controller
{
    /** The longest half or quarter a match can be set to. */
    private const MAX_PERIOD_MINUTES = 60;

    public function __construct(private readonly GameBoardPresenter $presenter) {}

    public function show(Event $event): JsonResponse
    {
        Gate::authorize('manage', $event);
        $this->assertSupportedMatch($event);

        $board = $event->gameBoard;
        abort_unless($board !== null, 404, 'This match does not have a game board yet.');

        return $this->respond($event, $board);
    }

    public function lineup(Request $request, Event $event): JsonResponse
    {
        Gate::authorize('manage', $event);
        $this->assertSupportedMatch($event);
        $data = $request->validate([
            'starters' => ['sometimes', 'required', 'array'],
            'starters.*' => ['integer', 'distinct'],
            'out' => ['required_without:starters', 'integer'],
            'in' => ['required_without:starters', 'integer', 'different:out'],
            'version' => ['required', 'integer'],
        ]);
        $board = DB::transaction(function () use ($data, $event): EventGameBoard {
            $board = $this->lockedBoard($event);
            abort_if($board->isFinal() || ($board->rotation['version'] ?? 0) !== (int) $data['version'], 409, 'Refresh this lineup before editing.');
            // Eloquent only() uses lineup row IDs. The board sends athlete profile IDs.
            $entries = $event->lineupEntries->toBase()->keyBy('athlete_profile_id');
            if (isset($data['starters'])) {
                abort_unless(Rotation::editable($board), 409, 'The starting lineup is locked.');
                $ids = array_map('intval', $data['starters']);
                abort_if(array_diff($ids, $entries->keys()->all()), 422, 'Choose only lineup players.');
                $selected = $entries->only($ids);
                $limit = Rotation::LIMITS[$event->sport];
                foreach (['home' => $event->organization_id, 'away' => $event->opponent_organization_id] as $side => $org) {
                    $count = $selected->where('organization_id', $org)->count();
                    abort_if($count < 1 || $count > $limit, 422, "Select 1 to {$limit} starters for the {$side} team. You selected {$count}.");
                }
                $active = array_fill_keys($ids, true);
                $state = ['starters' => $active, 'active' => $active, 'seconds' => [], 'changes' => [], 'elapsed' => 0, 'sets' => $event->sport === 'VOLLEYBALL'];
            } else {
                Rotation::initialize($event, $board);
                $out = (int) $data['out'];
                $in = (int) $data['in'];
                abort_unless(isset($entries[$out],$entries[$in]) && $entries[$out]->organization_id === $entries[$in]->organization_id, 422, 'Choose players on the same team.');
                abort_unless(isset($board->rotation['active'][$out]) && ! isset($board->rotation['active'][$in]), 409, 'Choose an active player and a substitute.');
                Rotation::checkpoint($board);
                $state = $board->rotation;
                unset($state['active'][$out]);
                $state['active'][$in] = true;
                $state['changes'][] = ['out' => (string) $out, 'in' => (string) $in, 'period' => $board->period, 'seconds' => $state['elapsed']];
                if ($board->status === 'RUNNING') {
                    $board->seconds_remaining = $board->remainingSeconds();
                    $board->clock_started_at = now();
                }
            }
            $state['version'] = (int) $data['version'] + 1;
            $board->rotation = $state;
            $board->save();

            return $board;
        });

        return $this->respond($event, $board);
    }

    public function action(Request $request, Event $event): JsonResponse
    {
        Gate::authorize('manage', $event);
        $this->assertSupportedMatch($event);

        $data = $request->validate([
            'organizationSlug' => ['required', 'string', Rule::in(array_filter([$event->organization?->slug, $event->opponentOrganization?->slug]))],
            'athleteId' => ['nullable', 'integer'],
            'action' => ['required', Rule::in(array_column(GameBoardRules::for($event->sport)['actions'], 'key'))],
        ]);
        $rule = GameBoardRules::action($event->sport, $data['action']);
        $isTeamPlay = $rule['team'] ?? false;
        abort_if(! $isTeamPlay && empty($data['athleteId']), 422, 'Choose the player who made this play.');

        $lineup = $isTeamPlay ? null : EventLineupEntry::query()
            ->where('event_id', $event->id)
            ->where('athlete_profile_id', $data['athleteId'])
            ->whereHas('organization', fn ($query) => $query->where('slug', $data['organizationSlug']))
            ->with(['athlete', 'organization'])
            ->firstOrFail();

        $board = DB::transaction(function () use ($event, $lineup, $data, $rule, $request): EventGameBoard {
            $board = $this->lockedBoard($event);
            abort_if($board->isFinal(), 409, 'A final match cannot accept more plays.');

            Rotation::initialize($event, $board);
            abort_if($lineup && ! isset($board->rotation['active'][$lineup->athlete_profile_id]), 422, 'Substitute this player in before recording a play.');
            $board->rotation = array_merge($board->rotation, ['locked' => true]);
            $teamSide = $data['organizationSlug'] === $event->organization?->slug ? 'home' : 'away';
            if ($lineup) {
                $stats = $board->player_stats ?? [];
                $key = (string) $lineup->athlete_profile_id;
                $stats[$key] = array_replace(GameBoardRules::emptyStats($event->sport), $stats[$key] ?? []);
                foreach ($rule['stats'] as $stat => $increment) {
                    $stats[$key][$stat] += $increment;
                }
                $board->player_stats = $stats;
            }

            $scoringSide = ($rule['pointTo'] ?? 'own') === 'opponent' ? $this->otherSide($teamSide) : $teamSide;
            if ($rule['points'] > 0) {
                $board->addPoints($event->sport, $scoringSide, $rule['points'], (int) $board->period);
            }

            $log = $board->action_log ?? [];
            $log[] = [
                'id' => (string) str()->uuid(),
                'action' => $rule['key'],
                'points' => $rule['points'],
                'side' => $scoringSide,
                'period' => (int) $board->period,
                'secondsRemaining' => GameBoardRules::for($event->sport)['periodSeconds'] === null ? null : $board->remainingSeconds(),
                'athleteId' => $lineup ? (string) $lineup->athlete_profile_id : null,
                'athleteName' => $lineup ? trim("{$lineup->athlete?->first_name} {$lineup->athlete?->last_name}") : null,
                'jerseyNumber' => $lineup?->jersey_number,
                'organizationSlug' => $data['organizationSlug'],
                'organizationName' => $teamSide === 'home' ? $event->organization?->name : $event->opponentOrganization?->name,
                'registrarName' => trim("{$request->user()->first_name} {$request->user()->last_name}"),
                'createdAt' => now()->toIso8601String(),
            ];
            $board->action_log = array_slice($log, -500);
            $board->save();

            return $board;
        });

        return $this->respond($event, $board);
    }

    /** Removes one recorded play and reverses its statistics and score, for plays recorded by mistake. */
    public function undo(Event $event, string $actionId): JsonResponse
    {
        Gate::authorize('manage', $event);
        $this->assertSupportedMatch($event);

        $board = DB::transaction(function () use ($event, $actionId): EventGameBoard {
            $board = $this->lockedBoard($event);
            abort_if($board->isFinal(), 409, 'A final match cannot be changed.');

            $log = $board->action_log ?? [];
            $index = collect($log)->search(fn (array $entry): bool => ($entry['id'] ?? null) === $actionId);
            abort_if($index === false, 404, 'This play is no longer on the board.');
            $entry = $log[$index];
            $rule = GameBoardRules::action($event->sport, $entry['action']);
            $period = (int) ($entry['period'] ?? $board->period);
            abort_if(
                GameBoardRules::for($event->sport)['scoring'] === 'SETS' && $period < $board->period,
                409,
                "Set {$period} is finished, so its plays can no longer be undone.",
            );

            $key = isset($entry['athleteId']) ? (string) $entry['athleteId'] : null;
            $stats = $board->player_stats ?? [];
            if ($rule && $key !== null && isset($stats[$key])) {
                foreach ($rule['stats'] as $stat => $increment) {
                    $stats[$key][$stat] = max(0, (int) ($stats[$key][$stat] ?? 0) - $increment);
                }
                $board->player_stats = $stats;
            }

            $points = (int) ($entry['points'] ?? 0);
            if ($points > 0) {
                // Plays recorded before sides were logged scored for the team that made them.
                $side = $entry['side'] ?? (($entry['organizationSlug'] ?? null) === $event->organization?->slug ? 'home' : 'away');
                $board->addPoints($event->sport, $side, -$points, $this->periodHolding($board, $side, $points, $period));
            }

            array_splice($log, $index, 1);
            $board->action_log = $log;
            $board->save();

            return $board;
        });

        return $this->respond($event, $board);
    }

    /** Starts, pauses and resets the clock, moves to the next period or set, and ends the match. */
    public function clock(Request $request, Event $event): JsonResponse
    {
        Gate::authorize('manage', $event);
        $this->assertSupportedMatch($event);
        $rules = GameBoardRules::for($event->sport);
        $timed = $rules['periodSeconds'] !== null;

        $data = $request->validate([
            'period' => ['required', 'integer', "between:1,{$rules['periods']}"],
            // Checked against this match's own period length once the board is loaded.
            'secondsRemaining' => $timed ? ['required', 'integer', 'min:0'] : ['nullable', 'integer'],
            'status' => ['required', Rule::in([EventGameBoard::STATUS_RUNNING, EventGameBoard::STATUS_PAUSED, EventGameBoard::STATUS_FINAL])],
            'expectedPeriod' => ['required', 'integer'],
            'expectedStatus' => ['required', Rule::in([EventGameBoard::STATUS_RUNNING, EventGameBoard::STATUS_PAUSED])],
        ]);

        $board = DB::transaction(function () use ($event, $data, $rules, $timed, $request): EventGameBoard {
            $board = $this->lockedBoard($event);
            abort_if($board->isFinal(), 409, 'This match has already ended.');
            // Another registrar's phone may have moved the board on since this one last refreshed.
            abort_if(
                (int) $data['expectedPeriod'] !== (int) $board->period || $data['expectedStatus'] !== $board->status,
                409,
                'The board was updated on another device. Check the latest score and try again.',
            );
            abort_if($timed && $data['secondsRemaining'] > $board->periodSeconds($event->sport), 422, 'The clock cannot be set above the length of a '.strtolower($rules['periodLabel']).'.');
            abort_if($data['period'] < $board->period, 422, 'A finished period cannot be reopened.');
            abort_if($data['period'] > $board->period + 1, 422, 'Periods are played one at a time.');

            if ($rules['scoring'] === 'SETS') {
                $this->closeSetIfNeeded($event, $board, $data);
            }

            Rotation::initialize($event, $board);
            Rotation::checkpoint($board);
            $board->period = $data['period'];
            $board->seconds_remaining = $timed ? $data['secondsRemaining'] : 0;
            $board->status = $data['status'];
            $board->clock_started_at = $data['status'] === EventGameBoard::STATUS_RUNNING ? now() : null;
            $board->period_scores = $board->periodScores();

            if ($board->isFinal()) {
                $board->finalized_at = now();
                $board->recalculateScore($event->sport);
                abort_if($rules['scoring'] === 'SETS' && $board->home_score === $board->away_score, 422, 'A volleyball match cannot end level on sets.');
                if ($event->sport === 'SOCCER') {
                    $this->creditCleanSheets($event, $board);
                }
            } else {
                $board->recalculateScore($event->sport);
            }
            $board->save();

            if ($board->isFinal()) {
                app(GameBoardRankingSync::class)->syncPlayers($event, $request->user()->id);
            }

            return $board;
        });

        return $this->respond($event, $board);
    }

    /**
     * Sets how long each half or quarter lasts in this match, before the first one has started.
     */
    public function periodLength(Request $request, Event $event): JsonResponse
    {
        Gate::authorize('manage', $event);
        $this->assertSupportedMatch($event);
        $rules = GameBoardRules::for($event->sport);
        abort_if($rules['periodSeconds'] === null, 422, 'This sport is not played against a clock.');

        $data = $request->validate([
            'minutes' => ['required', 'integer', 'between:1,'.self::MAX_PERIOD_MINUTES],
        ]);

        $board = DB::transaction(function () use ($event, $data, $rules): EventGameBoard {
            $board = $this->lockedBoard($event);
            abort_unless(
                $board->periodLengthEditable($event->sport),
                409,
                'The '.strtolower($rules['periodLabel']).' length can only be changed before the first '.strtolower($rules['periodLabel']).' starts.',
            );

            $seconds = $data['minutes'] * 60;
            $board->forceFill([
                // The sport's standard length is stored as null, so a later change to the standard still applies.
                'period_seconds' => $seconds === $rules['periodSeconds'] ? null : $seconds,
                'seconds_remaining' => $seconds,
            ])->save();

            return $board;
        });

        return $this->respond($event, $board);
    }

    /**
     * Volleyball: a set is over once a team reaches 25 points (15 in the fifth set) with a two-point lead. Moving to
     * the next set needs the current one to be over and the match still undecided. Ending the match needs the set in
     * play to be over, or not started yet (it is then dropped).
     *
     * @param  array{period: int, status: string}  $data
     */
    private function closeSetIfNeeded(Event $event, EventGameBoard $board, array &$data): void
    {
        $rules = GameBoardRules::for($event->sport);
        $scores = $board->periodScores();
        $current = $scores[$board->period - 1];
        $target = GameBoardRules::setTarget($event->sport, (int) $board->period);
        $unfinished = "Set {$board->period} is not over yet: a team needs {$target} points and a two-point lead.";

        if ($data['status'] === EventGameBoard::STATUS_FINAL) {
            if ($board->period > 1 && $current['home'] === 0 && $current['away'] === 0) {
                array_pop($scores);
                $board->period_scores = $scores;
                $board->period = $board->period - 1;
                $data['period'] = $board->period;
            } else {
                abort_if(GameBoardRules::setWinner($event->sport, (int) $board->period, $current) === null, 422, $unfinished);
            }

            return;
        }

        if ($data['period'] === $board->period + 1) {
            abort_if(GameBoardRules::setWinner($event->sport, (int) $board->period, $current) === null, 422, $unfinished);
            $played = array_slice($scores, 0, $board->period);
            $homeSets = count(array_filter($played, fn (array $set): bool => $set['home'] > $set['away']));
            $awaySets = count(array_filter($played, fn (array $set): bool => $set['away'] > $set['home']));
            abort_if(max($homeSets, $awaySets) >= $rules['setsToWin'], 422, 'This set decides the match. End the match instead of starting another set.');
        }
    }

    /** Soccer: goalkeepers and defenders whose team conceded nothing get a clean sheet. */
    private function creditCleanSheets(Event $event, EventGameBoard $board): void
    {
        $stats = $board->player_stats ?? [];
        foreach ($event->lineupEntries()->with('athlete.sports')->get() as $entry) {
            $key = (string) $entry->athlete_profile_id;
            $stats[$key] = array_replace(GameBoardRules::emptyStats($event->sport), $stats[$key] ?? []);
            $conceded = $entry->organization_id === $event->organization_id ? $board->away_score : $board->home_score;
            $position = $entry->athlete?->sports->firstWhere('sport', 'SOCCER')?->position;
            $stats[$key]['clean_sheets'] = Rotation::played($board, (int) $key) && $conceded === 0 && in_array($position, SportStatistics::CLEAN_SHEET_POSITIONS, true) ? 1 : 0;
        }
        $board->player_stats = $stats;
    }

    /**
     * The period to take an undone play's points from: the one it was recorded in, or for boards scored before
     * periods were tracked, the first period that holds enough of that side's points.
     */
    private function periodHolding(EventGameBoard $board, string $side, int $points, int $period): int
    {
        $scores = $board->periodScores();
        if (($scores[$period - 1][$side] ?? 0) >= $points) {
            return $period;
        }

        foreach ($scores as $index => $score) {
            if ($score[$side] >= $points) {
                return $index + 1;
            }
        }

        return $period;
    }

    private function lockedBoard(Event $event): EventGameBoard
    {
        return EventGameBoard::query()->where('event_id', $event->id)->lockForUpdate()->firstOrFail();
    }

    private function otherSide(string $side): string
    {
        return $side === 'home' ? 'away' : 'home';
    }

    private function respond(Event $event, EventGameBoard $board): JsonResponse
    {
        return response()->json(['data' => $this->presenter->present($event, $board->fresh() ?? $board, forOfficials: true)])
            ->header('Cache-Control', 'private, no-store');
    }

    private function assertSupportedMatch(Event $event): void
    {
        abort_unless($event->type === 'MATCH' && GameBoardRules::supports($event->sport), 422, 'A live game board is not available for this sport.');
        abort_unless($event->started_at !== null, 409, 'Start the match before opening its game board.');
        abort_if($event->isCancelled(), 409, 'A cancelled match cannot be recorded.');
    }
}
