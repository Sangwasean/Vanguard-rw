<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Registrars belong to an organisation and enter athletes on its behalf. Profiles they create are managed by the
     * organisation and wait for the family (identified by email) to confirm and take ownership.
     */
    public function up(): void
    {
        Schema::create('organization_registrars', function (Blueprint $table) {
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('appointed_by_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->primary(['organization_id', 'user_id']);
        });

        Schema::table('athlete_profiles', function (Blueprint $table) {
            $table->foreignId('owner_id')->nullable()->change();
            $table->string('owner_email')->nullable()->index();
            $table->timestamp('owner_confirmed_at')->nullable();
            $table->foreignId('managed_by_organization_id')->nullable()->constrained('organizations')->nullOnDelete();
            $table->foreignId('created_by_id')->nullable()->constrained('users')->nullOnDelete();
        });

        // Profiles that existed before registrars were created by their owners, so they are already confirmed.
        DB::table('athlete_profiles')->whereNotNull('owner_id')->update(['owner_confirmed_at' => DB::raw('created_at')]);

        // Adults who chose "Create my athlete profile" become athletes rather than guardians.
        DB::table('users')
            ->where('account_type', 'GUARDIAN')
            ->where('onboarding_goal', 'my_profile')
            ->update(['account_type' => 'ATHLETE']);
    }

    public function down(): void
    {
        DB::table('users')->where('account_type', 'ATHLETE')->update(['account_type' => 'GUARDIAN']);
        DB::table('users')->where('account_type', 'REGISTRAR')->update(['account_type' => null]);

        Schema::table('athlete_profiles', function (Blueprint $table) {
            $table->dropConstrainedForeignId('created_by_id');
            $table->dropConstrainedForeignId('managed_by_organization_id');
            $table->dropColumn(['owner_email', 'owner_confirmed_at']);
        });

        Schema::dropIfExists('organization_registrars');
    }
};
