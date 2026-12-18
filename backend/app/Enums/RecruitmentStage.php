<?php

namespace App\Enums;

/**
 * Where an athlete is in a scout's recruitment process. Values match RecruitmentStage in frontend/src/lib/api-recruitment.ts.
 */
enum RecruitmentStage: string
{
    case Discovered = 'DISCOVERED';
    case Shortlisted = 'SHORTLISTED';
    case Observing = 'OBSERVING';
    case Evaluated = 'EVALUATED';
    case Trial = 'TRIAL';
    case Selected = 'SELECTED';
    case NotSelected = 'NOT_SELECTED';

    public function label(): string
    {
        return match ($this) {
            self::Discovered => 'Discovered',
            self::Shortlisted => 'Shortlisted',
            self::Observing => 'Under observation',
            self::Evaluated => 'Evaluated',
            self::Trial => 'Trial',
            self::Selected => 'Selected',
            self::NotSelected => 'Not selected',
        };
    }

    /** Selected and not selected end the process: no more follow-up reminders. */
    public function isFinal(): bool
    {
        return $this === self::Selected || $this === self::NotSelected;
    }
}
