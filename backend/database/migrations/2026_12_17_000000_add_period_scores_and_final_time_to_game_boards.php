<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Game boards keep the score of every period (quarters, halves or volleyball sets) and the moment the match ended, so
 * results can be shown in the feed and the matches section in the order they were played.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('event_game_boards', function (Blueprint $table): void {
            $table->json('period_scores')->nullable()->after('away_score');
            $table->timestamp('finalized_at')->nullable()->after('clock_started_at');
            $table->index(['status', 'finalized_at']);
        });

        // Existing boards only know the running score, so it is kept as the first period's score.
        DB::table('event_game_boards')->orderBy('id')->each(function (object $board): void {
            DB::table('event_game_boards')->where('id', $board->id)->update([
                'period_scores' => json_encode([['home' => (int) $board->home_score, 'away' => (int) $board->away_score]]),
                'finalized_at' => $board->status === 'FINAL' ? $board->updated_at : null,
            ]);
        });
    }

    public function down(): void
    {
        Schema::table('event_game_boards', function (Blueprint $table): void {
            $table->dropIndex(['status', 'finalized_at']);
            $table->dropColumn(['period_scores', 'finalized_at']);
        });
    }
};
