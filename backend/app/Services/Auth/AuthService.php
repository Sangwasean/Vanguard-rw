<?php

namespace App\Services\Auth;

use App\Exceptions\OtpException;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Random\RandomException;
use RuntimeException;

class AuthService
{
    public function generateAndSaveOtp(User $user): string
    {
        $expirationMinutes = config('auth.email-verification_code_expires');
        try {
            $number = random_int(0, 999999);
        } catch (RandomException $e) {
            throw new RuntimeException('Unable to generate a secure OTP.', 0, $e);
        }

        $otp = str_pad((string) $number, 6, '0', STR_PAD_LEFT);

        $user->email_verification_code_hash = Hash::make($otp);
        $user->email_verification_expires_at = now()->addMinutes($expirationMinutes);

        $user->save();

        return $otp;
    }

    public function verifyEmailAndReturnAccessToken(string $email, string $otp): string
    {
        return DB::transaction(function () use ($email, $otp): string {
            $user = User::query()
                ->where('email', $email)
                ->lockForUpdate()
                ->first();

            if (! $user || ! $user->email_verification_code_hash || ! Hash::check($otp, $user->email_verification_code_hash)) {
                throw new OtpException('Invalid Email or OTP');
            }

            if (! $user->email_verification_expires_at || $user->email_verification_expires_at->isPast()) {
                throw new OtpException('OTP has expired, request for a new one');
            }

            $user->update([
                'email_verified_at' => now(),
                'email_verification_code_hash' => null,
                'email_verification_expires_at' => null,
            ]);

            return $user->createToken('access_token')->plainTextToken;
        });
    }
}
