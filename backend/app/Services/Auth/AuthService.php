<?php

namespace App\Services\Auth;

use App\Exceptions\EmailVerificationException;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Random\RandomException;
use RuntimeException;

class AuthService
{
    public function generateEmailVerificationToken(User $user): string
    {
        try {
            $token = bin2hex(random_bytes(32));
        } catch (RandomException $e) {
            throw new RuntimeException('Unable to generate a secure email verification token.', 0, $e);
        }

        $user->forceFill([
            'email_verification_token_hash' => hash('sha256', $token),
            'email_verification_token_expires_at' => now()->addMinutes(config('auth.email_verification_token_expires')),
        ])->save();

        return $token;
    }

    public function verifyEmailToken(string $token): void
    {
        $tokenHash = hash('sha256', $token);

        DB::transaction(function () use ($tokenHash): void {
            $user = User::query()
                ->where('email_verification_token_hash', $tokenHash)
                ->lockForUpdate()
                ->first();

            if (! $user || ! $user->email_verification_token_expires_at || $user->email_verification_token_expires_at->isPast()) {
                throw new EmailVerificationException;
            }

            $user->update([
                'email_verified_at' => now(),
                'email_verification_token_hash' => null,
                'email_verification_token_expires_at' => null,
            ]);
        });
    }
}
