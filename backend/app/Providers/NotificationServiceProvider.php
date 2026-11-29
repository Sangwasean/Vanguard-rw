<?php

namespace App\Providers;

use App\Models\AthleteVerification;
use App\Models\ContactRequest;
use App\Models\EventRegistration;
use App\Models\Message;
use App\Models\OrganizationRosterEntry;
use App\Models\ScoutApplication;
use App\Observers\Notifications\AthleteVerificationObserver;
use App\Observers\Notifications\ContactRequestObserver;
use App\Observers\Notifications\EventRegistrationObserver;
use App\Observers\Notifications\MessageObserver;
use App\Observers\Notifications\OrganizationRosterEntryObserver;
use App\Observers\Notifications\ScoutApplicationObserver;
use Illuminate\Support\ServiceProvider;

/**
 * Wires platform notifications to the flows that trigger them, without touching each feature's code.
 */
class NotificationServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        ContactRequest::observe(ContactRequestObserver::class);
        Message::observe(MessageObserver::class);
        OrganizationRosterEntry::observe(OrganizationRosterEntryObserver::class);
        EventRegistration::observe(EventRegistrationObserver::class);
        ScoutApplication::observe(ScoutApplicationObserver::class);
        AthleteVerification::observe(AthleteVerificationObserver::class);
    }
}
