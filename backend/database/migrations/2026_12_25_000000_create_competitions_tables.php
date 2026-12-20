<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('competitions', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 120)->unique();
            $table->string('name', 120);
            $table->string('sport', 20);
            $table->string('format', 20);
            $table->string('age_group', 20)->nullable();
            $table->string('gender', 10)->nullable();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->foreignId('created_by_id')->nullable()->constrained('users')->nullOnDelete();
            $table->text('description')->nullable();
            $table->timestamps();

            $table->index('sport');
        });

        Schema::create('competition_seasons', function (Blueprint $table) {
            $table->id();
            $table->foreignId('competition_id')->constrained()->cascadeOnDelete();
            $table->string('name', 40);
            $table->date('starts_on');
            $table->date('ends_on')->nullable();
            $table->unsignedTinyInteger('points_for_win')->default(3);
            $table->unsignedTinyInteger('points_for_draw')->default(1);
            $table->timestamps();

            $table->unique(['competition_id', 'name']);
        });

        Schema::create('competition_teams', function (Blueprint $table) {
            $table->id();
            $table->foreignId('competition_season_id')->constrained()->cascadeOnDelete();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->timestamps();

            $table->unique(['competition_season_id', 'organization_id']);
        });

        Schema::table('events', function (Blueprint $table) {
            $table->foreignId('competition_season_id')->nullable()->after('opponent_organization_id')->constrained()->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->dropConstrainedForeignId('competition_season_id');
        });
        Schema::dropIfExists('competition_teams');
        Schema::dropIfExists('competition_seasons');
        Schema::dropIfExists('competitions');
    }
};
