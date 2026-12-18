<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('player_evaluations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('athlete_profile_id')->constrained()->cascadeOnDelete();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->foreignId('author_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('event_id')->nullable()->constrained()->nullOnDelete();
            $table->string('sport', 20);
            $table->string('position', 10)->nullable();
            $table->date('evaluated_on');
            $table->string('period', 60)->nullable();
            $table->json('ratings');
            $table->decimal('overall', 3, 1);
            $table->text('strengths')->nullable();
            $table->text('areas_to_improve')->nullable();
            $table->text('summary');
            $table->boolean('shared_with_scouts')->default(false);
            $table->timestamps();

            $table->index(['athlete_profile_id', 'evaluated_on']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('player_evaluations');
    }
};
