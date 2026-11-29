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
        Schema::create('events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organizer_id')->constrained('users')->cascadeOnDelete();
            $table->string('type', 16);
            $table->string('visibility', 12)->default('PUBLIC');
            $table->string('sport', 16);
            $table->string('title', 80);
            $table->string('description', 600);
            $table->timestamp('starts_at')->index();
            $table->timestamp('ends_at');
            $table->timestamp('registration_deadline')->nullable();
            $table->unsignedInteger('fee_rwf')->default(0);
            $table->unsignedInteger('capacity');
            $table->unsignedTinyInteger('min_age');
            $table->unsignedTinyInteger('max_age');
            $table->string('gender', 8)->nullable();
            $table->string('host_name', 120);
            $table->string('province', 80);
            $table->string('district', 80)->index();
            $table->string('sector', 80)->nullable();
            $table->string('venue_name', 120);
            $table->decimal('lat', 9, 6);
            $table->decimal('lng', 9, 6);
            $table->timestamp('published_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->timestamps();
        });

        Schema::create('event_registrations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->foreignId('athlete_profile_id')->constrained()->cascadeOnDelete();
            $table->foreignId('registered_by')->constrained('users')->cascadeOnDelete();
            $table->string('pass_token_hash', 64)->unique();
            $table->text('pass_token');
            $table->char('pass_code', 6);
            $table->timestamp('checked_in_at')->nullable();
            $table->foreignId('checked_in_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('check_in_method', 8)->nullable();
            $table->timestamps();

            $table->unique(['event_id', 'athlete_profile_id']);
            $table->unique(['event_id', 'pass_code']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('event_registrations');
        Schema::dropIfExists('events');
    }
};
