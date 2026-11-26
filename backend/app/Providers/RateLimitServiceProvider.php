<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class RateLimitServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        $this->registerApiLimiter();
        $this->registerSignupLimiter();
        $this->registerEmailVerificationLimiter();
        $this->registerEmailVerificationResendLimiter();
        $this->registerLoginLimiter();
        $this->registerPasswordForgotLimiter();
        $this->registerPasswordResetLimiter();
        $this->registerPasswordChangeLimiter();
    }

    private function registerApiLimiter(): void
    {
        RateLimiter::for('api', function (Request $request) {
            return Limit::perMinute(60)->by($request->user()?->id ?: $request->ip());
        });
    }

    private function registerSignupLimiter(): void
    {
        RateLimiter::for('signup', function (Request $request) {
            $ip = $request->ip();

            return [
                Limit::perMinute(5)->by('register-ip-minute:' . $ip),
                Limit::perHour(20)->by('register-ip-hour:' . $ip),
                Limit::perDay(50)->by('register-ip-day:' . $ip),
            ];
        });
    }

    private function registerEmailVerificationLimiter(): void
    {
        RateLimiter::for('email-verification', function (Request $request) {
            $tokenKey = hash('sha256', (string) $request->input('token', ''));

            return [
                Limit::perMinute(30)->by('verify-ip:' . $request->ip()),
                Limit::perMinutes(10, 5)->by('verify-token:' . $tokenKey),
            ];
        });
    }

    private function registerEmailVerificationResendLimiter(): void
    {
        RateLimiter::for('email-verification-resend', function (Request $request) {
            $emailKey = $this->emailKey($request);

            return [
                Limit::perMinute(10)->by('resend-ip:' . $request->ip()),
                Limit::perMinute(1)->by('resend-email-minute:' . $emailKey),
                Limit::perHour(5)->by('resend-email-hour:' . $emailKey),
                Limit::perDay(10)->by('resend-email-day:' . $emailKey),
            ];
        });
    }

    private function registerLoginLimiter(): void
    {
        RateLimiter::for('login', function (Request $request) {
            $emailKey = $this->emailKey($request);
            $ip = $request->ip();

            return [
                Limit::perMinute(20)->by('login-ip:' . $ip),
                Limit::perMinute(5)->by('login-email-ip:' . $emailKey . '|' . $ip),
                Limit::perHour(50)->by('login-email:' . $emailKey),
            ];
        });
    }

    private function registerPasswordForgotLimiter(): void
    {
        RateLimiter::for('password-forgot', function (Request $request) {
            $emailKey = $this->emailKey($request);

            return [
                Limit::perMinute(5)->by('forgot-ip:' . $request->ip()),
                Limit::perMinute(1)->by('forgot-email-minute:' . $emailKey),
                Limit::perHour(5)->by('forgot-email-hour:' . $emailKey),
            ];
        });
    }

    private function registerPasswordResetLimiter(): void
    {
        RateLimiter::for('password-reset', function (Request $request) {
            $emailKey = $this->emailKey($request);

            return [
                Limit::perMinute(10)->by('reset-ip:' . $request->ip()),
                Limit::perMinutes(10, 10)->by('reset-email:' . $emailKey),
            ];
        });
    }

    private function registerPasswordChangeLimiter(): void
    {
        RateLimiter::for('password-change', function (Request $request) {
            $userId = $request->user()->getAuthIdentifier();

            return [
                Limit::perMinute(5)->by('password-change-minute:' . $userId),
                Limit::perHour(10)->by('password-change-hour:' . $userId),
            ];
        });
    }



    /** Normalised, hashed email used to build cache keys. */
    private function emailKey(Request $request): string
    {
        $email = strtolower(trim((string) $request->input('email', '')));

        return hash('sha256', $email);
    }
}
