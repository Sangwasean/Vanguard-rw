<?php

namespace App\Observers\Notifications;

use App\Enums\ScoutApplicationStatus;
use App\Models\ScoutApplication;
use App\Services\Notifications\Notifier;
use Illuminate\Contracts\Events\ShouldHandleEventsAfterCommit;

/**
 * Tells admins about new and resubmitted applications. Decisions use an atomic query update, so the review
 * controller notifies the applicant itself.
 */
class ScoutApplicationObserver implements ShouldHandleEventsAfterCommit
{
    public function __construct(private readonly Notifier $notifier) {}

    public function created(ScoutApplication $application): void
    {
        if ($application->status === ScoutApplicationStatus::Pending) {
            $this->notifier->scoutApplicationSubmitted($application);
        }
    }

    /**
     * A rejected application sent in again goes back to the queue.
     */
    public function updated(ScoutApplication $application): void
    {
        if ($application->wasChanged('status') && $application->status === ScoutApplicationStatus::Pending) {
            $this->notifier->scoutApplicationSubmitted($application);
        }
    }
}
