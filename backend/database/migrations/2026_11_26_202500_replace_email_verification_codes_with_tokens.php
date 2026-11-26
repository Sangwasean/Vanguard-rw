<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->char('email_verification_token_hash', 64)->nullable()->unique();
            $table->timestamp('email_verification_token_expires_at')->nullable();
            $table->dropColumn(['email_verification_code_hash', 'email_verification_expires_at']);
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('email_verification_code_hash')->nullable();
            $table->timestamp('email_verification_expires_at')->nullable();
            $table->dropUnique(['email_verification_token_hash']);
            $table->dropColumn(['email_verification_token_hash', 'email_verification_token_expires_at']);
        });
    }
};
