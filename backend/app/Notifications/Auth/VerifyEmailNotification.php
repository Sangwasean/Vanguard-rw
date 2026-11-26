<?php

namespace App\Notifications\Auth;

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
        private readonly string $otp
    ) {}

    public function backoff(): array
    {
        return [10, 60];
    }

    /**
     * Get the notification's delivery channels.
     *
     * @param object $notifiable
     *
     * @return array<int, string>
     */
    public function via($notifiable): array
    {
        return ['mail'];
    }

    /**
     * Get the mail representation of the notification.
     *
     * @param object $notifiable
     */
    public function toMail($notifiable): MailMessage
    {
        $appName = config('app.name');
        $expiresInMinutes = config('auth.email-verification_code_expires');

        return (new MailMessage)
            ->subject('Verify your email address')
            ->view(
                [
                    'emails.verify-email.verify-email',
                    'emails.verify-email.verify-email-text',
                ],

                [
                    'code' => $this->otp,
                    'expiresInMinutes' => $expiresInMinutes,
                    'appName' => $appName
                ]
            );
    }

    /**
     * Get the array representation of the notification.
     *
     * @param object $notifiable
     *
     * @return array<string, mixed>
     */
    public function toArray($notifiable): array
    {
        return [
            //
        ];
    }
}
