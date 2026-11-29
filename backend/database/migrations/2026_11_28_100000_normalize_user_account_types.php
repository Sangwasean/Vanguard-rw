<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Derive a role for accounts that finished onboarding before roles existed, and clear values that are not roles.
     */
    public function up(): void
    {
        $roles = ['GUARDIAN', 'SCOUT', 'ORG_ADMIN', 'EVENT_ORGANIZER', 'SUPER_ADMIN'];

        DB::table('users')
            ->whereNotNull('account_type')
            ->whereNotIn('account_type', $roles)
            ->update(['account_type' => null]);

        DB::table('users')
            ->whereNull('account_type')
            ->where('onboarding_goal', 'discover')
            ->update(['account_type' => 'SCOUT']);

        DB::table('users')
            ->whereNull('account_type')
            ->whereNotNull('onboarding_goal')
            ->update(['account_type' => 'GUARDIAN']);
    }

    /**
     * Roles cannot be reliably reverted; the column keeps its normalized values.
     */
    public function down(): void {}
};
