<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Game boards are now created when a match starts instead of on first view, so started matches get their missing
 * board. Clean sheets on finalized soccer boards were credited to every player; only goalkeepers and defenders keep
 * them.
 */
return new class extends Migration
{
    /** @var array<string, int> */
    private const PERIOD_SECONDS = ['BASKETBALL' => 600, 'SOCCER' => 2700];

    /** @var list<string> */
    private const CLEAN_SHEET_POSITIONS = ['GK', 'CB', 'LB', 'RB'];

    public function up(): void
    {
        $this->createMissingBoards();
        $this->creditCleanSheetsToDefendersOnly();
    }

    public function down(): void
    {
        // Data corrections only; nothing to undo.
    }

    private function createMissingBoards(): void
    {
        DB::table('events')
            ->where('type', 'MATCH')
            ->whereIn('sport', array_keys(self::PERIOD_SECONDS))
            ->whereNotNull('started_at')
            ->whereNotExists(fn ($query) => $query->select(DB::raw(1))->from('event_game_boards')->whereColumn('event_game_boards.event_id', 'events.id'))
            ->orderBy('id')
            ->get(['id', 'sport'])
            ->each(fn ($event) => DB::table('event_game_boards')->insert([
                'event_id' => $event->id,
                'seconds_remaining' => self::PERIOD_SECONDS[$event->sport],
                'player_stats' => '[]',
                'action_log' => '[]',
                'created_at' => now(),
                'updated_at' => now(),
            ]));
    }

    private function creditCleanSheetsToDefendersOnly(): void
    {
        DB::table('event_game_boards')
            ->join('events', 'events.id', '=', 'event_game_boards.event_id')
            ->where('events.sport', 'SOCCER')
            ->where('event_game_boards.status', 'FINAL')
            ->orderBy('event_game_boards.id')
            ->get(['event_game_boards.id', 'event_game_boards.event_id', 'event_game_boards.player_stats'])
            ->each(function ($board): void {
                $stats = json_decode($board->player_stats, true) ?: [];
                $defenders = DB::table('event_lineup_entries')
                    ->join('athlete_sports', 'athlete_sports.athlete_profile_id', '=', 'event_lineup_entries.athlete_profile_id')
                    ->where('event_lineup_entries.event_id', $board->event_id)
                    ->where('athlete_sports.sport', 'SOCCER')
                    ->whereIn('athlete_sports.position', self::CLEAN_SHEET_POSITIONS)
                    ->pluck('event_lineup_entries.athlete_profile_id')
                    ->map(fn ($id): string => (string) $id)
                    ->all();

                foreach ($stats as $athleteId => $playerStats) {
                    if (! in_array((string) $athleteId, $defenders, true) && ($playerStats['clean_sheets'] ?? 0) > 0) {
                        $stats[$athleteId]['clean_sheets'] = 0;
                    }
                }

                DB::table('event_game_boards')->where('id', $board->id)->update(['player_stats' => json_encode($stats)]);
            });
    }
};
