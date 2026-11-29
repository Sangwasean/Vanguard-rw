<?php

namespace App\Observers\Notifications;

use App\Models\EventRegistration;
use App\Services\Notifications\Notifier;
use Illuminate\Contracts\Events\ShouldHandleEventsAfterCommit;

class EventRegistrationObserver implements ShouldHandleEventsAfterCommit
{
    public function __construct(private readonly Notifier $notifier) {}

    public function created(EventRegistration $registration): void
    {
        $this->notifier->registrationCreated($registration);
    }
}
