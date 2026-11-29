<?php

namespace App\Notifications;

use App\Models\AthleteProfile;
use App\Notifications\Channels\MailpitChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Invites a family without a Vanguard account to create one and confirm the athlete a registrar entered.
 * Only the athlete's first name is included, because the address was typed by a third party.
 */
class AthleteClaimInvitation extends Notification implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public function __construct(public readonly AthleteProfile $athlete)
    {
        $this->afterCommit();
    }

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        $channels = ['mail'];

        if (config('mail.mailpit_copy_enabled')) {
            $channels[] = MailpitChannel::class;
        }

        return $channels;
    }

    public function toMail(object $notifiable): MailMessage
    {
        $organization = $this->athlete->managingOrganization?->name ?? 'A club';
        $email = (string) $notifiable->routeNotificationFor('mail', $this);
        $url = rtrim((string) config('auth.frontend_url'), '/').'/register?email='.rawurlencode($email);

        return (new MailMessage)
            ->subject("{$organization} added {$this->athlete->first_name} to Vanguard")
            ->line("{$organization} entered {$this->athlete->first_name}'s sports details on Vanguard, Rwanda's youth sports platform, and named you as the person who manages the profile.")
            ->line('Create a free account with this email address to check the details and decide whether to publish them. Nothing is visible to scouts until you confirm.')
            ->action('Create your account', $url)
            ->line('If you do not know this club, you can ignore this email and the details will not be published.');
    }

    public function toMailpit(object $notifiable): MailMessage
    {
        return $this->toMail($notifiable);
    }
}
