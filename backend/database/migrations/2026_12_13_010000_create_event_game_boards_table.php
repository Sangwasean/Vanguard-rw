<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('event_game_boards', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('event_id')->unique()->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('period')->default(1);
            $table->unsignedSmallInteger('seconds_remaining')->default(600);
            $table->string('status', 16)->default('PAUSED');
            $table->timestamp('clock_started_at')->nullable();
            $table->unsignedSmallInteger('home_score')->default(0);
            $table->unsignedSmallInteger('away_score')->default(0);
            $table->json('player_stats');
            $table->json('action_log');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('event_game_boards');
    }
};
