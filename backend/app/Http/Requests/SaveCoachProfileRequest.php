<?php

namespace App\Http\Requests;

use App\Enums\Role;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * The public part of a coach's profile.
 */
class SaveCoachProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasRole(Role::Coach) ?? false;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'bio' => ['nullable', 'string', 'max:600'],
            'sports' => ['present', 'array', 'list', 'max:7'],
            'sports.*' => ['required', 'distinct', Rule::in(array_keys(SaveAthleteDraftRequest::POSITIONS))],
            'yearsExperience' => ['nullable', 'integer', 'min:0', 'max:60'],
            'qualifications' => ['nullable', 'string', 'max:160'],
        ];
    }

    /**
     * Details mapped onto CoachProfile columns.
     *
     * @return array<string, mixed>
     */
    public function profile(): array
    {
        $validated = $this->validated();

        return [
            'bio' => $validated['bio'] ?? null,
            'sports' => $validated['sports'],
            'years_experience' => $validated['yearsExperience'] ?? null,
            'qualifications' => $validated['qualifications'] ?? null,
        ];
    }
}
