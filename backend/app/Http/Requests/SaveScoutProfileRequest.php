<?php

namespace App\Http\Requests;

use App\Enums\Role;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * The public part of a scout's profile: a short bio and the sports and districts they cover.
 */
class SaveScoutProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasRole(Role::Scout) && $this->user()->scoutApplication !== null;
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
            'districts' => ['present', 'array', 'list', 'max:30'],
            'districts.*' => ['required', 'string', 'distinct', 'max:80'],
        ];
    }

    /**
     * @return array<callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                $locations = json_decode(file_get_contents(resource_path('data/rwanda-locations.json')), true, flags: JSON_THROW_ON_ERROR);
                $known = collect($locations)->flatMap(fn (array $province): array => array_column($province['districts'] ?? [], 'name'));

                foreach ($this->input('districts', []) as $index => $district) {
                    if (! $known->contains($district)) {
                        $validator->errors()->add("districts.{$index}", "{$district} is not a district in Rwanda.");
                    }
                }
            },
        ];
    }
}
