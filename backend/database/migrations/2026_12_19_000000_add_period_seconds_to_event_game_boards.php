<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Lets each match set its own half or quarter length (youth games are often shorter). Null keeps the sport's
 * standard length from GameBoardRules.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('event_game_boards', function (Blueprint $table) {
            $table->unsignedSmallInteger('period_seconds')->nullable()->after('seconds_remaining');
        });
    }

    public function down(): void
    {
        Schema::table('event_game_boards', function (Blueprint $table) {
            $table->dropColumn('period_seconds');
        });
    }
};
