<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Game boards keep the score of every period (quarters, halves or volleyball sets) and the moment the match ended, so
 * results can be shown in the feed and the matches section in the order they were played.
 *
 * Volleyball, handball and netball matches that were started before their game boards existed get an empty board.
 */
return new class extends Migration
{
    /** Clock length of the sports that gained a game board in this release. Volleyball has no clock. */
    private const NEW_BOARD_SECONDS = ['VOLLEYBALL' => 0, 'HANDBALL' => 1800, 'NETBALL' => 900];

    public function up(): void
    {
        Schema::table('event_game_boards', function (Blueprint $table): void {
            $table->json('period_scores')->nullable()->after('away_score');
            $table->timestamp('finalized_at')->nullable()->after('clock_started_at');
            $table->index(['status', 'finalized_at']);
        });

        DB::table('event_game_boards')
            ->join('events', 'events.id', '=', 'event_game_boards.event_id')
            ->leftJoin('organizations', 'organizations.id', '=', 'events.organization_id')
            ->select('event_game_boards.*', 'organizations.slug as home_slug')
            ->orderBy('event_game_boards.id')
            ->each(function (object $board): void {
                DB::table('event_game_boards')->where('id', $board->id)->update([
                    'period_scores' => json_encode($this->periodScores($board)),
                    'finalized_at' => $board->status === 'FINAL' ? $board->updated_at : null,
                ]);
            });

        DB::table('events')
            ->where('type', 'MATCH')
            ->whereIn('sport', array_keys(self::NEW_BOARD_SECONDS))
            ->whereNotNull('started_at')
            ->whereNull('cancelled_at')
            ->whereNotExists(fn ($query) => $query->select(DB::raw(1))->from('event_game_boards')->whereColumn('event_game_boards.event_id', 'events.id'))
            ->orderBy('id')
            ->each(function (object $event): void {
                DB::table('event_game_boards')->insert([
                    'event_id' => $event->id,
                    'period' => 1,
                    'seconds_remaining' => self::NEW_BOARD_SECONDS[$event->sport],
                    'status' => 'PAUSED',
                    'home_score' => 0,
                    'away_score' => 0,
                    'period_scores' => json_encode([['home' => 0, 'away' => 0]]),
                    'player_stats' => json_encode([]),
                    'action_log' => json_encode([]),
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            });
    }

    /**
     * Rebuilds the score of each period from the play-by-play. The log keeps the latest plays only, so points it no
     * longer holds belong to the earliest plays and are counted in the first period.
     *
     * @return list<array{home: int, away: int}>
     */
    private function periodScores(object $board): array
    {
        $scores = array_fill(0, max(1, (int) $board->period), ['home' => 0, 'away' => 0]);
        foreach (json_decode((string) $board->action_log, true) ?: [] as $play) {
            $points = (int) ($play['points'] ?? 0);
            if ($points <= 0) {
                continue;
            }
            $side = $play['side'] ?? (($play['organizationSlug'] ?? null) === $board->home_slug ? 'home' : 'away');
            $index = min(count($scores), max(1, (int) ($play['period'] ?? 1))) - 1;
            $scores[$index][$side] += $points;
        }

        foreach (['home', 'away'] as $side) {
            $missing = (int) $board->{$side.'_score'} - array_sum(array_column($scores, $side));
            if ($missing < 0) {
                return [['home' => (int) $board->home_score, 'away' => (int) $board->away_score]];
            }
            $scores[0][$side] += $missing;
        }

        return $scores;
    }

    public function down(): void
    {
        Schema::table('event_game_boards', function (Blueprint $table): void {
            $table->dropIndex(['status', 'finalized_at']);
            $table->dropColumn(['period_scores', 'finalized_at']);
        });
    }
};
