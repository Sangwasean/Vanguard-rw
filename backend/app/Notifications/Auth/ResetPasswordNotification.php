<?php

namespace App\Notifications\Auth;

use App\Notifications\Channels\MailpitChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class ResetPasswordNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public function __construct(
        private readonly string $token
    ) {}

    public function backoff(): array
    {
        return [10, 60];
    }

    /** @param object $notifiable */
    public function via($notifiable): array
    {
        $channels = ['mail'];

        if (config('mail.mailpit_copy_enabled')) {
            $channels[] = MailpitChannel::class;
        }

        return $channels;
    }

    /** @param object $notifiable */
    public function toMail($notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Reset your password')
            ->view(
                [
                    'emails.reset-password.reset-password',
                    'emails.reset-password.reset-password-text',
                ],

                [
                    'resetUrl' => $this->resetUrl($notifiable),
                    'expiresInMinutes' => (int) config('auth.passwords.users.expire'),
                    'appName' => config('app.name'),
                ]
            );
    }

    /** Build the local inspection copy using the dedicated Mailpit transport. */
    public function toMailpit($notifiable): MailMessage
    {
        return $this->toMail($notifiable)->mailer('mailpit');
    }

    /** @param object $notifiable */
    public function toArray($notifiable): array
    {
        return [];
    }

    /**
     * The token and email go after the "#" (the URL fragment).
     * Browsers never send the fragment to a server and never include it in
     * the Referer header, so it cannot end up in access logs.
     */
    private function resetUrl(object $notifiable): string
    {
        $fragment = http_build_query([
            'token' => $this->token,
            'email' => $notifiable->getEmailForPasswordReset(),
        ]);

        return rtrim(config('app.frontend_url'), '/').'/reset-password#'.$fragment;
    }
}
