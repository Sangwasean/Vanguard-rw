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
        Schema::create('organization_followers', function (Blueprint $table) {
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamps();

            $table->primary(['organization_id', 'user_id']);
            $table->index('user_id');
        });

        Schema::table('organization_roster_entries', function (Blueprint $table) {
            $table->string('initiated_by', 16)->default('ORGANIZATION');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('organization_roster_entries', function (Blueprint $table) {
            $table->dropColumn('initiated_by');
        });

        Schema::dropIfExists('organization_followers');
    }
};
