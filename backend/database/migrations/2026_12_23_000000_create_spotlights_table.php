<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('spotlights', function (Blueprint $table) {
            $table->id();
            $table->string('category', 40);
            $table->foreignId('athlete_profile_id')->constrained()->cascadeOnDelete();
            $table->string('sport', 20);
            $table->date('period_start');
            $table->date('period_end');
            $table->string('headline', 120);
            $table->string('reason', 500);
            $table->json('stats')->nullable();
            $table->string('status', 20);
            $table->foreignId('created_by_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('decided_by_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('decided_at')->nullable();
            $table->timestamp('published_at')->nullable();
            $table->timestamps();

            $table->unique(['category', 'athlete_profile_id', 'period_start']);
            $table->index(['status', 'published_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('spotlights');
    }
};
