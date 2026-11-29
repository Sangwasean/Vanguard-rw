<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Coaches join an organisation's staff and keep notes on its athletes. Approved scouts get a public profile so
     * families can see who is asking to contact their child.
     */
    public function up(): void
    {
        Schema::create('organization_coaches', function (Blueprint $table) {
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('appointed_by_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('title', 60)->nullable();
            $table->timestamps();

            $table->primary(['organization_id', 'user_id']);
        });

        Schema::create('athlete_coach_notes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('athlete_profile_id')->constrained()->cascadeOnDelete();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->foreignId('author_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('body', 1000);
            $table->timestamps();

            $table->index(['athlete_profile_id', 'created_at']);
        });

        Schema::table('scout_applications', function (Blueprint $table) {
            $table->string('bio', 600)->nullable();
            $table->json('sports')->nullable();
            $table->json('districts')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('scout_applications', function (Blueprint $table) {
            $table->dropColumn(['bio', 'sports', 'districts']);
        });

        Schema::dropIfExists('athlete_coach_notes');
        Schema::dropIfExists('organization_coaches');
    }
};
