<?php

namespace App\Http\Requests\Auth;

use App\Enums\Role;
use App\Http\Requests\SaveAthleteDraftRequest;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Validator;

class CompleteAthleteOnboardingRequest extends SaveAthleteDraftRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return array_merge(parent::rules(), [
            'goal' => ['required', 'in:my_profile,manage_athlete'],
        ]);
    }

    /** @return array<callable(Validator): void> */
    public function after(): array
    {
        return array_merge(parent::after(), [function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            if ($this->input('goal') !== 'my_profile') {
                return;
            }

            $age = Carbon::parse($this->input('dateOfBirth'), 'Africa/Kigali')
                ->diffInYears(Carbon::today('Africa/Kigali'));

            if ($age < 18 || $this->user()?->hasRole(Role::Athlete) && $this->user()->athleteProfiles()->exists()) {
                $validator->errors()->add('dateOfBirth', 'Athlete accounts are for adults creating their own profile.');
            }
        }]);
    }
}
