<?php

namespace App\Notifications;

use App\Models\ContactMessage;
use App\Notifications\Channels\MailpitChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Emails a contact form message to the support inbox.
 */
class ContactMessageReceived extends Notification implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public function __construct(public readonly ContactMessage $contactMessage) {}

    /**
     * @return array<int, int>
     */
    public function backoff(): array
    {
        return [10, 60];
    }

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        $channels = ['mail'];

        if (config('mail.mailpit_copy_enabled')) {
            $channels[] = MailpitChannel::class;
        }

        return $channels;
    }

    public function toMail(object $notifiable): MailMessage
    {
        $message = $this->contactMessage;

        $mail = (new MailMessage)
            ->subject("[{$message->reference}] {$message->topic->label()}: {$message->name}")
            ->replyTo($message->email, $message->name)
            ->greeting("New contact message {$message->reference}")
            ->line("Topic: {$message->topic->label()}")
            ->line("From: {$message->name} <{$message->email}>");

        if ($message->phone) {
            $mail->line("Phone: {$message->phone}");
        }

        if ($message->organization) {
            $mail->line("Organisation: {$message->organization}");
        }

        return $mail->line('Message:')->line($message->message);
    }

    public function toMailpit(object $notifiable): MailMessage
    {
        return $this->toMail($notifiable);
    }
}
