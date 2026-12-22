<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('player_highlights', function (Blueprint $table) {
            $table->string('category', 20)->nullable();
            $table->string('position', 20)->nullable();
            $table->string('action_id', 36)->nullable();
            $table->index(['status', 'sport', 'category']);
        });
    }

    public function down(): void
    {
        Schema::table('player_highlights', function (Blueprint $table) {
            $table->dropIndex(['status', 'sport', 'category']);
            $table->dropColumn(['category', 'position', 'action_id']);
        });
    }
};
