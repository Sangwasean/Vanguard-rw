<?php

namespace App\Notifications;

use App\Enums\NotificationKind;
use App\Models\User;
use App\Notifications\Channels\MailpitChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * One in-app notification, optionally also emailed when the user's preference for its category allows it.
 *
 * Text is composed by App\Services\Notifications\Notifier, which applies the child-safety naming rules.
 */
class PlatformNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /**
     * @param  array<string, int|string>  $subject  Ids used to collapse repeats, e.g. ['conversation_id' => 4].
     */
    public function __construct(
        public readonly NotificationKind $kind,
        public readonly string $title,
        public readonly string $body,
        public readonly ?string $href = null,
        public readonly array $subject = [],
    ) {
        $this->afterCommit();
    }

    /**
     * @return array<int, string>
     */
    public function via(User $notifiable): array
    {
        $channels = ['database'];

        if ($notifiable->wantsEmailFor($this->kind->category())) {
            $channels[] = 'mail';

            if (config('mail.mailpit_copy_enabled')) {
                $channels[] = MailpitChannel::class;
            }
        }

        return $channels;
    }

    /**
     * @return array{kind: string, title: string, body: string, href: string|null, subject: array<string, int|string>}
     */
    public function toArray(User $notifiable): array
    {
        return [
            'kind' => $this->kind->value,
            'title' => $this->title,
            'body' => $this->body,
            'href' => $this->href,
            'subject' => $this->subject,
        ];
    }

    public function toMail(User $notifiable): MailMessage
    {
        $message = (new MailMessage)
            ->subject($this->title)
            ->line($this->body);

        if ($this->href) {
            $message->action('Open Vanguard', rtrim((string) config('auth.frontend_url'), '/').$this->href);
        }

        return $message->line('You can change which emails you get in Settings.');
    }

    /** Build the local inspection copy using the dedicated Mailpit transport. */
    public function toMailpit(User $notifiable): MailMessage
    {
        return $this->toMail($notifiable)->mailer('mailpit');
    }
}
