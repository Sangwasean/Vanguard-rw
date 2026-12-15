<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Tokens used to expire a fixed 14 days after sign-in. They now expire after 14 days without use, tracked in
 * expires_at, so tokens issued before the change keep the deadline they were given.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('personal_access_tokens')
            ->whereNull('expires_at')
            ->orderBy('id')
            ->chunkById(500, function ($tokens): void {
                foreach ($tokens as $token) {
                    DB::table('personal_access_tokens')
                        ->where('id', $token->id)
                        ->update(['expires_at' => Carbon::parse($token->created_at)->addDays(14)]);
                }
            });
    }

    public function down(): void
    {
        //
    }
};
