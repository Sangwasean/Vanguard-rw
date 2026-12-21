<?php

namespace App\Console\Commands;

use App\Models\SavedSearch;
use App\Services\Notifications\Notifier;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

/**
 * Once a day, tells scouts how many newly published athletes match each saved search that has alerts on.
 */
#[Signature('saved-searches:send-alerts')]
#[Description('Notify scouts about newly published athletes matching their saved searches')]
class SendSavedSearchAlerts extends Command
{
    public function handle(Notifier $notifier): int
    {
        $sent = 0;
        SavedSearch::query()->where('alerts', true)->with('user')->lazyById()->each(function (SavedSearch $search) use ($notifier, &$sent): void {
            $checkedAt = now();
            if ($search->user?->canSearchAthletes()) {
                $count = $search->newMatches()->count();
                if ($count > 0) {
                    $notifier->savedSearchMatched($search, $count);
                    $sent++;
                }
            }
            $search->forceFill(['last_checked_at' => $checkedAt])->save();
        });

        $this->info("Sent {$sent} saved search alerts.");

        return self::SUCCESS;
    }
}
