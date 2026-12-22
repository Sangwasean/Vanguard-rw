<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('scout_shortlists', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name', 80);
            $table->unique(['user_id', 'name']);
        });

        Schema::create('scout_shortlist_athletes', function (Blueprint $table): void {
            $table->foreignId('scout_shortlist_id')->constrained()->cascadeOnDelete();
            $table->foreignId('athlete_profile_id')->constrained()->cascadeOnDelete();
            $table->primary(['scout_shortlist_id', 'athlete_profile_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('scout_shortlist_athletes');
        Schema::dropIfExists('scout_shortlists');
    }
};
