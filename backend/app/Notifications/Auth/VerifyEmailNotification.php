<?php

namespace App\Notifications\Auth;

use App\Notifications\Channels\MailpitChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class VerifyEmailNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /**
     * Create a new notification instance.
     */
    public function __construct(
        private readonly string $verificationToken
    ) {}

    public function backoff(): array
    {
        return [10, 60];
    }

    /**
     * Get the notification's delivery channels.
     *
     * @param  object  $notifiable
     * @return array<int, string>
     */
    public function via($notifiable): array
    {
        $channels = ['mail'];

        if (config('mail.mailpit_copy_enabled')) {
            $channels[] = MailpitChannel::class;
        }

        return $channels;
    }

    /**
     * Get the mail representation of the notification.
     *
     * @param  object  $notifiable
     */
    public function toMail($notifiable): MailMessage
    {
        $appName = config('app.name');
        $expiresInMinutes = config('auth.email_verification_token_expires');
        $verificationUrl = rtrim(config('auth.frontend_url'), '/')
            .'/verify-email#token='
            .rawurlencode($this->verificationToken);

        return (new MailMessage)
            ->subject('Confirm your Vanguard email address')
            ->view(
                [
                    'emails.verify-email.verify-email',
                    'emails.verify-email.verify-email-text',
                ],

                [
                    'verificationUrl' => $verificationUrl,
                    'expiresInMinutes' => $expiresInMinutes,
                    'appName' => $appName,
                ]
            );
    }

    /** Build the local inspection copy using the dedicated Mailpit transport. */
    public function toMailpit($notifiable): MailMessage
    {
        return $this->toMail($notifiable)->mailer('mailpit');
    }

    /**
     * Get the array representation of the notification.
     *
     * @param  object  $notifiable
     * @return array<string, mixed>
     */
    public function toArray($notifiable): array
    {
        return [
            //
        ];
    }
}
