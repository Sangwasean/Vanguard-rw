<?php

namespace App\Services\Auth;

use Laravel\Sanctum\Events\TokenAuthenticated;

/**
 * Keeps an access token alive while it is being used. A token lapses after `sanctum.idle_expiration` minutes without
 * a request, and Sanctum still rejects it once `sanctum.expiration` minutes have passed since sign-in.
 */
class SlidingTokenExpiry
{
    /** Renew at most this often, so a busy session does not write the token row on every request. */
    private const RENEW_EVERY_MINUTES = 60;

    public function handle(TokenAuthenticated $event): void
    {
        $token = $event->token;
        $idleMinutes = (int) config('sanctum.idle_expiration');

        if ($idleMinutes <= 0) {
            return;
        }

        $renewed = now()->addMinutes($idleMinutes);

        if ($token->expires_at === null || $token->expires_at->lt($renewed->copy()->subMinutes(self::RENEW_EVERY_MINUTES))) {
            $token->forceFill(['expires_at' => $renewed])->save();
        }
    }
}
