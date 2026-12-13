<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table): void {
            $table->timestamp('started_at')->nullable();
            $table->decimal('lat', 9, 6)->nullable()->change();
            $table->decimal('lng', 9, 6)->nullable()->change();
        });

        Schema::create('event_registrars', function (Blueprint $table): void {
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->primary(['event_id', 'user_id']);
        });

        Schema::create('event_lineup_entries', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->foreignId('athlete_profile_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('jersey_number');
            $table->timestamps();
            $table->unique(['event_id', 'athlete_profile_id']);
            $table->unique(['event_id', 'organization_id', 'jersey_number']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('event_lineup_entries');
        Schema::dropIfExists('event_registrars');
        Schema::table('events', function (Blueprint $table): void {
            $table->dropColumn('started_at');
        });
    }
};
