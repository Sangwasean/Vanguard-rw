<?php

namespace App\Http\Requests\Registrar;

use App\Enums\Role;
use App\Http\Requests\SaveAthleteDraftRequest;
use App\Models\AthleteProfile;

/**
 * A registrar enters an athlete's basic roster details. Athlete physical and sport details belong to the athlete owner.
 */
class RegistrarAthleteRequest extends SaveAthleteDraftRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        return $user !== null && $user->hasVerifiedEmail() && $user->hasRole(Role::Registrar);
    }

    protected function requiresGuardianRelationship(): bool
    {
        return false;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $athlete = $this->route('athlete');
        $creating = ! $athlete instanceof AthleteProfile;

        return array_merge(parent::rules(), [
            'organizationSlug' => $creating ? ['required', 'string', 'max:140'] : ['prohibited'],
            'ownerEmail' => [$creating ? 'required' : 'sometimes', 'email:rfc', 'max:255'],
            'guardianRelationship' => ['prohibited'],
            'milestones' => ['present', 'array', 'list', 'max:10'],
            'heightCm' => ['prohibited'],
            'weightKg' => ['prohibited'],
            'sports.*.position' => ['prohibited'],
            'sports.*.dominantSide' => ['prohibited'],
            'sports.*.yearsPlaying' => ['prohibited'],
            'sports.*.style' => ['prohibited'],
        ]);
    }

    /**
     * Custom messages for the fields only registrars send.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'ownerEmail.required' => 'Enter the email of the parent or guardian (or the athlete, if they are 18 or over).',
            'organizationSlug.required' => 'Choose the organisation you are registering this athlete for.',
            'consent.accepted' => 'Confirm the family has agreed to these details being entered.',
        ];
    }
}
