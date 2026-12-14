<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('athlete_stat_lines', function (Blueprint $table): void {
            $table->string('source', 16)->default('MANUAL')->after('qualified');
            $table->index(['sport', 'season', 'source']);
        });
    }

    public function down(): void
    {
        Schema::table('athlete_stat_lines', function (Blueprint $table): void {
            $table->dropIndex(['sport', 'season', 'source']);
            $table->dropColumn('source');
        });
    }
};
