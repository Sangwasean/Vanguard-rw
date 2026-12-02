<?php

namespace App\Http\Resources\Concerns;

use App\Enums\Role;
use App\Models\User;

/**
 * Names shown across a guardian-consent thread. Contact details are never included.
 */
trait DescribesParticipants
{
    /**
     * The scout, coach or club member, as the guardian sees them.
     *
     * @return array{id: string, name: string, role: string|null, verified: bool}
     */
    protected function requesterSummary(User $requester): array
    {
        $name = trim("{$requester->first_name} {$requester->last_name}");

        return [
            'id' => (string) $requester->id,
            'name' => $name !== '' ? $name : 'Vanguard member',
            'role' => $requester->account_type?->value,
            'verified' => $requester->canViewTalent(),
        ];
    }

    /**
     * The guardian, as the requester sees them: first name only, because a guardian's surname
     * usually reveals the minor's surname, which the athlete portfolio deliberately hides.
     *
     * @return array{id: string, name: string}
     */
    protected function guardianSummary(User $guardian): array
    {
        return [
            'id' => (string) $guardian->id,
            'name' => $guardian->first_name ?: ($guardian->hasRole(Role::Athlete) ? 'Athlete' : 'Guardian'),
        ];
    }
}
