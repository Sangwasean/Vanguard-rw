<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('recruitment_cases', function (Blueprint $table): void {
            $table->foreignId('assigned_to_id')->nullable()->constrained('users')->nullOnDelete();
            $table->index('assigned_to_id');
        });
        Schema::table('spotlights', function (Blueprint $table): void {
            $table->foreignId('organization_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('athlete_profile_id')->nullable()->change();
            $table->unique(['organization_id', 'category', 'sport', 'period_start'], 'spotlight_team_period_unique');
        });
    }

    public function down(): void
    {
        DB::table('spotlights')->whereNull('athlete_profile_id')->delete();
        Schema::table('spotlights', function (Blueprint $table): void {
            $table->dropUnique('spotlight_team_period_unique');
            $table->dropConstrainedForeignId('organization_id');
            $table->foreignId('athlete_profile_id')->nullable(false)->change();
        });
        Schema::table('recruitment_cases', function (Blueprint $table): void {
            $table->dropIndex(['assigned_to_id']);
            $table->dropConstrainedForeignId('assigned_to_id');
        });
    }
};
