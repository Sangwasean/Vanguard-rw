<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('athlete_profiles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('owner_id')->constrained('users')->cascadeOnDelete();
            $table->string('slug', 120)->unique();
            $table->string('first_name', 80);
            $table->string('last_name', 80);
            $table->date('date_of_birth')->index();
            $table->string('gender', 8);
            $table->string('province', 80);
            $table->string('district', 80)->index();
            $table->string('sector', 80)->nullable();
            $table->string('cell', 80)->nullable();
            $table->string('village', 80)->nullable();
            $table->string('bio', 300)->nullable();
            $table->string('guardian_relationship', 24)->nullable();
            $table->timestamp('verified_at')->nullable();
            $table->timestamp('published_at')->nullable()->index();
            $table->timestamps();
        });

        Schema::create('athlete_sports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('athlete_profile_id')->constrained()->cascadeOnDelete();
            $table->string('sport', 16);
            $table->boolean('is_primary')->default(false);
            $table->string('position', 12)->nullable();
            $table->string('dominant_side', 8)->nullable();
            $table->unsignedTinyInteger('years_playing')->nullable();
            $table->string('style', 16)->nullable();
            $table->timestamps();

            $table->unique(['athlete_profile_id', 'sport']);
            $table->index(['sport', 'position']);
        });

        Schema::create('athlete_milestones', function (Blueprint $table) {
            $table->id();
            $table->foreignId('athlete_profile_id')->constrained()->cascadeOnDelete();
            $table->string('title', 100);
            $table->string('sport', 16);
            $table->date('achieved_on');
            $table->string('source', 100)->nullable();
            $table->timestamp('verified_at')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('athlete_milestones');
        Schema::dropIfExists('athlete_sports');
        Schema::dropIfExists('athlete_profiles');
    }
};
