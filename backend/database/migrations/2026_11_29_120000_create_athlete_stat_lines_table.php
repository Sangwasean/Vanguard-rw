<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Season statistics recorded by an organisation's registrar. The rating is computed from the metrics when the line
     * is saved, so rankings can be ordered in SQL.
     */
    public function up(): void
    {
        Schema::create('athlete_stat_lines', function (Blueprint $table) {
            $table->id();
            $table->foreignId('athlete_profile_id')->constrained()->cascadeOnDelete();
            $table->string('sport', 16);
            $table->string('season', 4);
            $table->json('metrics');
            $table->decimal('rating', 10, 3)->nullable();
            $table->boolean('qualified')->default(false);
            $table->foreignId('recorded_by_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('organization_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();

            $table->unique(['athlete_profile_id', 'sport', 'season']);
            $table->index(['sport', 'season', 'qualified', 'rating']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('athlete_stat_lines');
    }
};
