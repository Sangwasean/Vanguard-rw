<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('development_plans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('athlete_profile_id')->constrained()->cascadeOnDelete();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->foreignId('author_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('sport', 20);
            $table->string('title', 120);
            $table->text('focus')->nullable();
            $table->date('starts_on');
            $table->date('ends_on')->nullable();
            $table->string('status', 20)->default('ACTIVE');
            $table->timestamps();

            $table->index(['athlete_profile_id', 'status']);
        });

        Schema::create('development_goals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('development_plan_id')->constrained()->cascadeOnDelete();
            $table->string('title', 160);
            $table->string('stat_key', 40)->nullable();
            $table->decimal('target_value', 8, 2)->nullable();
            $table->decimal('baseline_value', 8, 2)->nullable();
            $table->date('due_on')->nullable();
            $table->string('status', 20)->default('OPEN');
            $table->timestamp('achieved_at')->nullable();
            $table->string('coach_comment', 500)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('development_goals');
        Schema::dropIfExists('development_plans');
    }
};
