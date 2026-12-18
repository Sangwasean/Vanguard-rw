<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A scout's private recruitment pipeline (one case per athlete, with every stage change kept) and their structured
 * scouting reports.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('recruitment_cases', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('athlete_profile_id')->constrained()->cascadeOnDelete();
            $table->string('stage', 20);
            $table->text('notes')->nullable();
            $table->date('follow_up_on')->nullable();
            $table->string('follow_up_note', 200)->nullable();
            $table->timestamp('reminded_at')->nullable();
            $table->timestamp('stage_changed_at');
            $table->timestamps();

            $table->unique(['user_id', 'athlete_profile_id']);
            $table->index(['follow_up_on', 'reminded_at']);
        });

        Schema::create('recruitment_history', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('recruitment_case_id')->constrained()->cascadeOnDelete();
            $table->foreignId('changed_by_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('from_stage', 20)->nullable();
            $table->string('to_stage', 20);
            $table->string('note', 500)->nullable();
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('scouting_reports', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('athlete_profile_id')->constrained()->cascadeOnDelete();
            $table->foreignId('event_id')->nullable()->constrained()->nullOnDelete();
            $table->string('sport', 20);
            $table->string('position', 40)->nullable();
            $table->date('observed_on');
            $table->json('ratings');
            $table->text('strengths')->nullable();
            $table->text('weaknesses')->nullable();
            $table->text('summary');
            $table->string('recommendation', 20);
            $table->timestamps();

            $table->index(['user_id', 'athlete_profile_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('scouting_reports');
        Schema::dropIfExists('recruitment_history');
        Schema::dropIfExists('recruitment_cases');
    }
};
