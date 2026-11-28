<?php

namespace App\Enums;

/**
 * Topics offered on the public contact form. Values match the frontend form.
 */
enum ContactTopic: string
{
    case Support = 'support';
    case Club = 'club';
    case Event = 'event';
    case Safeguarding = 'safeguarding';
    case General = 'general';

    public function label(): string
    {
        return match ($this) {
            self::Support => 'Athlete or parent support',
            self::Club => 'Club or academy onboarding',
            self::Event => 'Tryout, camp, or event listing',
            self::Safeguarding => 'Under-18 safeguarding & privacy',
            self::General => 'General inquiry',
        };
    }
}
