<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('competition_seasons', function (Blueprint $table): void {
            $table->foreignId('parent_season_id')->nullable()->constrained('competition_seasons')->cascadeOnDelete();
            $table->string('division', 20)->nullable();
        });
        Schema::create('monthly_athlete_rankings', function (Blueprint $table): void {
            $table->foreignId('athlete_profile_id')->constrained()->cascadeOnDelete();
            $table->string('sport', 20);
            $table->date('month');
            $table->unsignedInteger('national_rank');
            $table->unsignedInteger('district_rank')->nullable();
            $table->decimal('rating', 12, 4);
            $table->primary(['athlete_profile_id', 'sport', 'month'], 'monthly_athlete_rankings_key');
        });
        Schema::create('platform_review_cases', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('reporter_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('kind', 20);
            $table->string('subject', 240);
            $table->text('details');
            $table->string('status', 20)->default('OPEN')->index();
            $table->text('resolution')->nullable();
            $table->foreignId('reviewer_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('platform_review_cases');
        Schema::dropIfExists('monthly_athlete_rankings');
        Schema::table('competition_seasons', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('parent_season_id');
            $table->dropColumn('division');
        });
    }
};
