<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('milestone_likes', function (Blueprint $table) {
            $table->foreignId('milestone_id')->constrained('athlete_milestones')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->primary(['milestone_id', 'user_id']);
        });
        Schema::create('milestone_comments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('milestone_id')->constrained('athlete_milestones')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->text('body');
            $table->timestamp('created_at');
            $table->index(['milestone_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('milestone_comments');
        Schema::dropIfExists('milestone_likes');
    }
};
