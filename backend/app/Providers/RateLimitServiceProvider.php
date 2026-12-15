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
        $this->registerDiscoverLimiter();
        $this->registerPeopleSearchLimiter();
        $this->registerStatsEntryLimiter();
        $this->registerScoutApplicationLimiter();
        $this->registerRosterInviteLimiter();
        $this->registerEventLimiters();
        $this->registerMessagingLimiters();
        $this->registerContactFormLimiter();
        $this->registerRegistrarEntryLimiter();
        $this->registerAvatarLimiter();
    }

    /**
     * Profile picture changes write files to disk, so allow a few retries but not a stream of uploads.
     */
    private function registerAvatarLimiter(): void
    {
        RateLimiter::for('avatar-uploads', function (Request $request) {
            $key = (string) ($request->user()?->id ?: $request->ip());

            return [
                Limit::perMinute(10)->by('avatar-uploads-minute:'.$key),
                Limit::perDay(50)->by('avatar-uploads-day:'.$key),
            ];
        });
    }

    /**
     * Registrars enter whole squads, so allow bursts, but cap what one account can write in a day.
     */
    private function registerRegistrarEntryLimiter(): void
    {
        RateLimiter::for('registrar-entries', function (Request $request) {
            $key = (string) ($request->user()?->id ?: $request->ip());

            return [
                Limit::perMinute(30)->by('registrar-entries-minute:'.$key),
                Limit::perDay(500)->by('registrar-entries-day:'.$key),
            ];
        });
    }

    /**
     * The public contact form needs no account, so limit it per IP address.
     */
    private function registerContactFormLimiter(): void
    {
        RateLimiter::for('contact-form', function (Request $request) {
            $ip = (string) $request->ip();

            return [
                Limit::perHour(5)->by('contact-form-hour:'.$ip),
                Limit::perDay(20)->by('contact-form-day:'.$ip),
            ];
        });
    }

    /**
     * Contact requests reach families of minors, so they are scarce; messages allow a normal chat pace.
     */
    private function registerMessagingLimiters(): void
    {
        RateLimiter::for('contact-requests', function (Request $request) {
            $userKey = (string) ($request->user()?->id ?: $request->ip());

            return [
                Limit::perHour(10)->by('contact-requests-hour:'.$userKey),
                Limit::perDay(30)->by('contact-requests-day:'.$userKey),
            ];
        });

        RateLimiter::for('messages', function (Request $request) {
            return Limit::perMinute(30)->by('messages:'.($request->user()?->id ?: $request->ip()));
        });
    }

    /**
     * Registration takes scarce spots; check-in allows a fast gate but stops token guessing.
     */
    private function registerEventLimiters(): void
    {
        RateLimiter::for('event-registration', function (Request $request) {
            return Limit::perMinute(10)->by('event-registration:'.($request->user()?->id ?: $request->ip()));
        });

        RateLimiter::for('event-checkin', function (Request $request) {
            return Limit::perMinute(120)->by('event-checkin:'.($request->user()?->id ?: $request->ip()));
        });
    }

    private function registerScoutApplicationLimiter(): void
    {
        RateLimiter::for('scout-application', function (Request $request) {
            $userKey = (string) ($request->user()?->id ?: $request->ip());

            return [
                Limit::perMinute(5)->by('scout-application-minute:'.$userKey),
                Limit::perDay(20)->by('scout-application-day:'.$userKey),
            ];
        });
    }

    /**
     * Athlete search returns minors' portfolios, so cap how fast one account can page through it.
     */
    /**
     * Registrars entering a squad's statistics one athlete at a time.
     */
    private function registerStatsEntryLimiter(): void
    {
        RateLimiter::for('stats-entry', function (Request $request) {
            return Limit::perMinute(60)->by('stats-entry:'.($request->user()?->id ?: $request->ip()));
        });
    }

    private function registerDiscoverLimiter(): void
    {
        RateLimiter::for('discover', function (Request $request) {
            $userKey = (string) ($request->user()?->id ?: $request->ip());

            return [
                Limit::perMinute(30)->by('discover-minute:'.$userKey),
                Limit::perDay(600)->by('discover-day:'.$userKey),
            ];
        });
    }

    /**
     * The top-bar search asks as the user types, so it allows more requests than talent search.
     */
    private function registerPeopleSearchLimiter(): void
    {
        RateLimiter::for('people-search', function (Request $request) {
            return Limit::perMinute(60)->by('people-search:'.($request->user()?->id ?: $request->ip()));
        });
    }

    /**
     * The general limit on every API call. Signed-in pages poll the API in the background (notifications, messages,
     * live scores and game boards), so an account gets room for several open tabs. Guests are counted per IP address,
     * which many people on one school or mobile network may share. Endpoints that write or send something have their
     * own, tighter limits.
     */
    private function registerApiLimiter(): void
    {
        RateLimiter::for('api', function (Request $request) {
            $user = $request->user();

            return $user
                ? Limit::perMinute(300)->by('api-user:'.$user->id)
                : Limit::perMinute(120)->by('api-ip:'.$request->ip());
        });
    }

    private function registerSignupLimiter(): void
    {
        RateLimiter::for('signup', function (Request $request) {
            $ip = $request->ip();

            return [
                Limit::perMinute(5)->by('register-ip-minute:'.$ip),
                Limit::perHour(20)->by('register-ip-hour:'.$ip),
                Limit::perDay(50)->by('register-ip-day:'.$ip),
            ];
        });
    }

    private function registerEmailVerificationLimiter(): void
    {
        RateLimiter::for('email-verification', function (Request $request) {
            $tokenKey = hash('sha256', (string) $request->input('token', ''));

            return [
                Limit::perMinute(30)->by('verify-ip:'.$request->ip()),
                Limit::perMinutes(10, 5)->by('verify-token:'.$tokenKey),
            ];
        });
    }

    private function registerEmailVerificationResendLimiter(): void
    {
        RateLimiter::for('email-verification-resend', function (Request $request) {
            $emailKey = $this->emailKey($request);

            return [
                Limit::perMinute(10)->by('resend-ip:'.$request->ip()),
                Limit::perMinute(1)->by('resend-email-minute:'.$emailKey),
                Limit::perHour(5)->by('resend-email-hour:'.$emailKey),
                Limit::perDay(10)->by('resend-email-day:'.$emailKey),
            ];
        });
    }

    private function registerLoginLimiter(): void
    {
        RateLimiter::for('login', function (Request $request) {
            $emailKey = $this->emailKey($request);
            $ip = $request->ip();

            return [
                Limit::perMinute(20)->by('login-ip:'.$ip),
                Limit::perMinute(5)->by('login-email-ip:'.$emailKey.'|'.$ip),
                Limit::perHour(50)->by('login-email:'.$emailKey),
            ];
        });
    }

    private function registerPasswordForgotLimiter(): void
    {
        RateLimiter::for('password-forgot', function (Request $request) {
            $emailKey = $this->emailKey($request);

            return [
                Limit::perMinute(5)->by('forgot-ip:'.$request->ip()),
                Limit::perMinute(1)->by('forgot-email-minute:'.$emailKey),
                Limit::perHour(5)->by('forgot-email-hour:'.$emailKey),
            ];
        });
    }

    private function registerPasswordResetLimiter(): void
    {
        RateLimiter::for('password-reset', function (Request $request) {
            $emailKey = $this->emailKey($request);

            return [
                Limit::perMinute(10)->by('reset-ip:'.$request->ip()),
                Limit::perMinutes(10, 10)->by('reset-email:'.$emailKey),
            ];
        });
    }

    private function registerPasswordChangeLimiter(): void
    {
        RateLimiter::for('password-change', function (Request $request) {
            $userId = $request->user()->getAuthIdentifier();

            return [
                Limit::perMinute(5)->by('password-change-minute:'.$userId),
                Limit::perHour(10)->by('password-change-hour:'.$userId),
            ];
        });
    }

    /** Normalised, hashed email used to build cache keys. */
    private function emailKey(Request $request): string
    {
        $email = strtolower(trim((string) $request->input('email', '')));

        return hash('sha256', $email);
    }

    /**
     * Stop an organization flooding families with roster invitations.
     */
    private function registerRosterInviteLimiter(): void
    {
        RateLimiter::for('roster-invites', function (Request $request) {
            $userKey = (string) ($request->user()?->id ?: $request->ip());

            return [
                Limit::perMinute(10)->by('roster-invites-minute:'.$userKey),
                Limit::perDay(100)->by('roster-invites-day:'.$userKey),
            ];
        });
    }
}
