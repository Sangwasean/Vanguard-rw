<?php

namespace App\Notifications\Channels;

use Illuminate\Contracts\Mail\Factory as MailFactory;
use Illuminate\Mail\Markdown;
use Illuminate\Notifications\Channels\MailChannel;
use Illuminate\Notifications\Notification;

/** Deliver a copy of a mail notification to the local Mailpit inbox. */
class MailpitChannel extends MailChannel
{
    public function __construct(MailFactory $mailer, Markdown $markdown)
    {
        parent::__construct($mailer, $markdown);
    }

    public function send($notifiable, Notification $notification)
    {
        if (! method_exists($notification, 'toMailpit')) {
            return;
        }

        $message = $notification->toMailpit($notifiable);

        if (! $notifiable->routeNotificationFor('mail', $notification)) {
            return;
        }

        return $this->mailer->mailer('mailpit')->send(
            $this->buildView($message),
            array_merge($message->data(), $this->additionalMessageData($notification)),
            $this->messageBuilder($notifiable, $notification, $message)
        );
    }
}
