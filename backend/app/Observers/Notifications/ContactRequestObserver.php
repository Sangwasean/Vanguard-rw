<?php

namespace App\Observers\Notifications;

use App\Enums\ContactRequestStatus;
use App\Models\ContactRequest;
use App\Services\Notifications\Notifier;
use Illuminate\Contracts\Events\ShouldHandleEventsAfterCommit;

class ContactRequestObserver implements ShouldHandleEventsAfterCommit
{
    public function __construct(private readonly Notifier $notifier) {}

    public function created(ContactRequest $request): void
    {
        $this->notifier->contactRequestReceived($request);
    }

    public function updated(ContactRequest $request): void
    {
        if ($request->wasChanged('status') && $request->status !== ContactRequestStatus::Pending) {
            $this->notifier->contactRequestDecided($request);
        }
    }
}
