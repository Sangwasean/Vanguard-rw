<?php

use App\Services\Rankings\BasketballGameRankingSync;
use App\Services\Rankings\SoccerGameRankingSync;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * A registrar's line and the game-board line for the same athlete, sport and season are kept as separate rows, so
 * finalizing a match no longer overwrites registrar-entered statistics. Game-board lines are then rebuilt with the
 * restored three-match minimum and the corrected clean sheets.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('athlete_stat_lines', function (Blueprint $table): void {
            $table->dropUnique(['athlete_profile_id', 'sport', 'season']);
            $table->unique(['athlete_profile_id', 'sport', 'season', 'source']);
        });

        app(SoccerGameRankingSync::class)->sync();
        app(BasketballGameRankingSync::class)->sync();
    }

    public function down(): void
    {
        DB::table('athlete_stat_lines')
            ->where('source', 'GAME')
            ->whereExists(fn ($query) => $query->select(DB::raw(1))
                ->from('athlete_stat_lines as manual')
                ->where('manual.source', 'MANUAL')
                ->whereColumn('manual.athlete_profile_id', 'athlete_stat_lines.athlete_profile_id')
                ->whereColumn('manual.sport', 'athlete_stat_lines.sport')
                ->whereColumn('manual.season', 'athlete_stat_lines.season'))
            ->delete();

        Schema::table('athlete_stat_lines', function (Blueprint $table): void {
            $table->dropUnique(['athlete_profile_id', 'sport', 'season', 'source']);
            $table->unique(['athlete_profile_id', 'sport', 'season']);
        });
    }
};
