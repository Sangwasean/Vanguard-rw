<?php

namespace App\Observers\Notifications;

use App\Models\Message;
use App\Services\Notifications\Notifier;
use Illuminate\Contracts\Events\ShouldHandleEventsAfterCommit;

class MessageObserver implements ShouldHandleEventsAfterCommit
{
    public function __construct(private readonly Notifier $notifier) {}

    public function created(Message $message): void
    {
        $this->notifier->messageSent($message);
    }

    public function updated(Message $message): void
    {
        if ($message->wasChanged('trial_response') && $message->trial_response !== null) {
            $this->notifier->trialAnswered($message);
        }
    }
}
