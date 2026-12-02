<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('athlete_profiles', function (Blueprint $table): void {
            $table->unsignedSmallInteger('height_cm')->nullable();
            $table->decimal('weight_kg', 5, 2)->nullable();
        });

        Schema::table('events', function (Blueprint $table): void {
            $table->foreignId('opponent_organization_id')->nullable()->constrained('organizations')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('events', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('opponent_organization_id');
        });

        Schema::table('athlete_profiles', function (Blueprint $table): void {
            $table->dropColumn(['height_cm', 'weight_kg']);
        });
    }
};
