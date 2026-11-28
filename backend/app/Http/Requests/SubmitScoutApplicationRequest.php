<?php

namespace App\Http\Requests;

use App\Models\ScoutApplication;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SubmitScoutApplicationRequest extends FormRequest
{
    /**
     * Role checks happen in the route middleware.
     */
    public function authorize(): bool
    {
        return $this->user()?->hasVerifiedEmail() ?? false;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'organisation' => ['required', 'string', 'min:2', 'max:120'],
            'scout_role' => ['required', Rule::in(ScoutApplication::SCOUT_ROLES)],
            'phone' => ['required', 'string', 'regex:/^\+2507[2389][0-9]{7}$/'],
            'reference' => ['nullable', 'string', 'max:80'],
            'reason' => ['required', 'string', 'min:20', 'max:500'],
        ];
    }
}
