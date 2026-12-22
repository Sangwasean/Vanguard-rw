<?php

namespace App\Console\Commands;

use App\Models\RecruitmentCase;
use App\Services\Notifications\Notifier;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('recruitment:send-follow-ups')]
#[Description('Remind scouts about pipeline follow-ups that are due today or overdue')]
class SendRecruitmentFollowUps extends Command
{
    public function handle(Notifier $notifier): int
    {
        $sent = 0;

        RecruitmentCase::query()
            ->whereNotNull('follow_up_on')
            ->whereDate('follow_up_on', '<=', today())
            ->whereNull('reminded_at')
            ->whereHas('athleteProfile', fn ($athletes) => $athletes->published())
            ->with(['scout', 'assignee', 'athleteProfile'])
            ->chunkById(100, function ($cases) use ($notifier, &$sent): void {
                foreach ($cases as $case) {
                    $notifier->recruitmentFollowUpDue($case);
                    $case->forceFill(['reminded_at' => now()])->save();
                    $sent++;
                }
            });

        $this->info("Sent {$sent} follow-up reminder(s).");

        return self::SUCCESS;
    }
}
