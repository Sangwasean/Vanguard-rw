<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('athlete_verifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('athlete_profile_id')->constrained()->cascadeOnDelete();
            $table->foreignId('submitted_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('document_type', 24);
            $table->string('document_path')->nullable();
            $table->string('document_mime', 64)->nullable();
            $table->date('claimed_date_of_birth');
            $table->date('document_date_of_birth')->nullable();
            $table->string('status', 16)->default('PENDING')->index();
            $table->string('rejection_reason', 300)->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamps();
        });

        // At most one pending submission per athlete. Partial indexes work on both PostgreSQL and SQLite.
        DB::statement("CREATE UNIQUE INDEX athlete_verifications_one_pending ON athlete_verifications (athlete_profile_id) WHERE status = 'PENDING'");

        Schema::create('athlete_verification_views', function (Blueprint $table) {
            $table->id();
            $table->foreignId('athlete_verification_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('ip_address', 45)->nullable();
            $table->timestamp('viewed_at');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('athlete_verification_views');
        Schema::dropIfExists('athlete_verifications');
    }
};
