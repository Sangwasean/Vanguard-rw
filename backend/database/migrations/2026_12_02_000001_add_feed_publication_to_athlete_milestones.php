<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('athlete_milestones', function (Blueprint $table) {
            $table->timestamp('published_at')->nullable()->index();
            $table->text('body')->nullable();
            $table->json('attachments')->nullable();
            $table->json('mentions')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('athlete_milestones', function (Blueprint $table) {
            $table->dropIndex(['published_at']);
            $table->dropColumn(['published_at', 'body', 'attachments', 'mentions']);
        });
    }
};
