<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('player_highlights', function (Blueprint $table) {
            $table->id();
            $table->foreignId('athlete_profile_id')->constrained()->cascadeOnDelete();
            $table->foreignId('event_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('added_by_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('sport', 20);
            $table->string('title', 120);
            $table->string('description', 500)->nullable();
            $table->string('provider', 10);
            $table->string('video_id', 32);
            $table->unsignedInteger('start_seconds')->nullable();
            $table->string('status', 20);
            $table->timestamp('decided_at')->nullable();
            $table->timestamps();

            $table->index(['athlete_profile_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('player_highlights');
    }
};
