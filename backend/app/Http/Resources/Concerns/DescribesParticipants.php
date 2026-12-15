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
     * @return array{id: string, name: string, avatarUrl: string|null, role: string|null, verified: bool}
     */
    protected function requesterSummary(User $requester): array
    {
        $name = trim("{$requester->first_name} {$requester->last_name}");

        return [
            'id' => (string) $requester->id,
            'name' => $name !== '' ? $name : 'Vanguard member',
            'avatarUrl' => $requester->avatarUrl(),
            'role' => $requester->account_type?->value,
            'verified' => $requester->canViewTalent(),
        ];
    }

    /**
     * The guardian, as the requester sees them: first name only, because a guardian's surname
     * usually reveals the minor's surname, which the athlete portfolio deliberately hides. Their
     * photo is shared only once they have approved contact, never on a request still waiting.
     *
     * @return array{id: string, name: string, avatarUrl: string|null}
     */
    protected function guardianSummary(User $guardian, bool $withPhoto = true): array
    {
        return [
            'id' => (string) $guardian->id,
            'name' => $guardian->first_name ?: ($guardian->hasRole(Role::Athlete) ? 'Athlete' : 'Guardian'),
            'avatarUrl' => $withPhoto ? $guardian->avatarUrl() : null,
        ];
    }
}
