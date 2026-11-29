<?php

namespace App\Http\Resources\Registrar;

use App\Http\Resources\AthleteProfileResource;
use App\Models\AthleteProfile;
use Illuminate\Http\Request;

/**
 * An athlete as the registrars who manage it see them: every detail they entered, plus the record's status.
 * Only returned for athletes the registrar manages (User::isRegistrarFor), so full details never reach anyone else.
 *
 * @mixin AthleteProfile
 */
class RegistrarAthleteResource extends AthleteProfileResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $managedHere = $this->managed_by_organization_id !== null
            && $request->user()?->registrarOrganizations()->whereKey($this->managed_by_organization_id)->exists();

        return array_merge(parent::toArray($request), [
            'lastName' => $this->last_name,
            'dateOfBirth' => $this->date_of_birth->toDateString(),
            'cell' => $this->cell,
            'village' => $this->village,
            'status' => $this->isAwaitingOwner() ? 'AWAITING_FAMILY' : ($this->isPublished() ? 'PUBLISHED' : 'PRIVATE'),
            'ownerEmail' => $managedHere ? $this->owner_email : null,
            'managedHere' => $managedHere,
            'organization' => $this->managingOrganization ? [
                'slug' => $this->managingOrganization->slug,
                'name' => $this->managingOrganization->name,
            ] : null,
            'createdAt' => $this->created_at?->toIso8601String(),
        ]);
    }
}
