<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('coach_profiles', function (Blueprint $table): void {
            $table->json('coaching_types')->nullable();
        });

        Schema::table('organizations', function (Blueprint $table): void {
            $table->string('country', 80)->default('Rwanda');
            $table->string('contact_email', 255)->nullable();
            $table->string('affiliation', 160)->nullable();
            $table->string('license_number', 100)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('organizations', function (Blueprint $table): void {
            $table->dropColumn(['country', 'contact_email', 'affiliation', 'license_number']);
        });

        Schema::table('coach_profiles', function (Blueprint $table): void {
            $table->dropColumn('coaching_types');
        });
    }
};
