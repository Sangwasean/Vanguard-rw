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
        Schema::create('organizations', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 120)->unique();
            $table->string('name', 120);
            $table->string('type', 16)->index();
            $table->json('sports');
            $table->string('province', 80);
            $table->string('district', 80)->index();
            $table->string('sector', 80)->nullable();
            $table->unsignedSmallInteger('founded')->nullable();
            $table->string('description', 1000)->nullable();
            $table->json('age_groups');
            $table->string('schedule', 120)->nullable();
            $table->string('facilities', 160)->nullable();
            $table->timestamp('verified_at')->nullable();
            $table->timestamps();
        });

        Schema::create('organization_admins', function (Blueprint $table) {
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamps();

            $table->primary(['organization_id', 'user_id']);
        });

        Schema::create('organization_roster_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->foreignId('athlete_profile_id')->constrained()->cascadeOnDelete();
            $table->foreignId('invited_by_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('status', 12)->index();
            $table->timestamp('responded_at')->nullable();
            $table->timestamps();

            $table->unique(['organization_id', 'athlete_profile_id']);
        });

        Schema::create('organization_announcements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->foreignId('author_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('body', 500);
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('organization_announcements');
        Schema::dropIfExists('organization_roster_entries');
        Schema::dropIfExists('organization_admins');
        Schema::dropIfExists('organizations');
    }
};
