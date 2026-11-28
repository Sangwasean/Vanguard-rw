<?php

namespace App\Observers\Notifications;

use App\Enums\VerificationStatus;
use App\Models\AthleteVerification;
use App\Services\Notifications\Notifier;
use Illuminate\Contracts\Events\ShouldHandleEventsAfterCommit;

class AthleteVerificationObserver implements ShouldHandleEventsAfterCommit
{
    public function __construct(private readonly Notifier $notifier) {}

    public function created(AthleteVerification $verification): void
    {
        $this->notifier->verificationSubmitted($verification);
    }

    public function updated(AthleteVerification $verification): void
    {
        if ($verification->wasChanged('status') && $verification->status !== VerificationStatus::Pending) {
            $this->notifier->verificationDecided($verification);
        }
    }
}
