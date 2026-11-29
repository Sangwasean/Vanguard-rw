<?php

namespace App\Observers\Notifications;

use App\Enums\RosterStatus;
use App\Models\OrganizationRosterEntry;
use App\Services\Notifications\Notifier;
use Illuminate\Contracts\Events\ShouldHandleEventsAfterCommit;

class OrganizationRosterEntryObserver implements ShouldHandleEventsAfterCommit
{
    public function __construct(private readonly Notifier $notifier) {}

    public function created(OrganizationRosterEntry $entry): void
    {
        if ($entry->status === RosterStatus::Pending) {
            $this->notifier->rosterEntryCreated($entry);
        }
    }

    /**
     * Re-opening an old row is a new invite or join request; any other status change is an answer.
     */
    public function updated(OrganizationRosterEntry $entry): void
    {
        if (! $entry->wasChanged('status')) {
            return;
        }

        if ($entry->status === RosterStatus::Pending) {
            $this->notifier->rosterEntryCreated($entry);

            return;
        }

        $this->notifier->rosterEntryAnswered($entry);
    }
}
