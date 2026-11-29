<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * An append-only history of who created or changed an athlete's record, so families can see what a registrar did.
     */
    public function up(): void
    {
        Schema::create('athlete_record_changes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('athlete_profile_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('action', 32);
            $table->json('changes')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['athlete_profile_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('athlete_record_changes');
    }
};
