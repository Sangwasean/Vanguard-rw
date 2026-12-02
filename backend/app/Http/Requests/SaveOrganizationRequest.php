<?php

namespace App\Http\Requests;

use App\Enums\OrganizationType;
use App\Enums\Role;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Organization details. Creating an organization also names its first administrator by email.
 * Authorization happens in the controller through OrganizationPolicy.
 */
class SaveOrganizationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $isCreating = $this->isMethod('post');

        return [
            'name' => ['required', 'string', 'max:120'],
            'type' => ['required', Rule::enum(OrganizationType::class)],
            'country' => ['nullable', 'string', Rule::in(['Rwanda'])],
            'sports' => ['required', 'array', 'list', 'min:1', 'max:7'],
            'sports.*' => ['required', 'distinct', Rule::in(array_keys(SaveAthleteDraftRequest::POSITIONS))],
            'province' => ['required', 'string', 'max:80'],
            'district' => ['required', 'string', 'max:80'],
            'sector' => ['nullable', 'string', 'max:80'],
            'founded' => ['nullable', 'integer', 'between:1900,'.Carbon::today('Africa/Kigali')->year],
            'description' => ['nullable', 'string', 'max:1000'],
            'ageGroups' => ['present', 'array', 'list', 'max:12'],
            'ageGroups.*' => ['required', 'string', 'max:12'],
            'schedule' => ['nullable', 'string', 'max:120'],
            'facilities' => ['nullable', 'string', 'max:160'],
            'contactEmail' => ['nullable', 'email:rfc', 'max:255'],
            'affiliation' => ['nullable', 'string', 'max:160'],
            'licenseNumber' => ['nullable', 'string', 'max:100'],
            'adminEmail' => [
                Rule::requiredIf($isCreating && $this->user()?->hasRole(Role::SuperAdmin)),
                Rule::prohibitedIf(! $isCreating || ! $this->user()?->hasRole(Role::SuperAdmin)),
                'email', 'exists:users,email',
            ],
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

                $data = $validator->validated();
                if ($this->isMethod('post')
                    && ! $this->user()?->hasRole(Role::SuperAdmin)
                    && ! in_array($data['type'], [OrganizationType::Club->value, OrganizationType::Academy->value, OrganizationType::Federation->value], true)) {
                    $validator->errors()->add('type', 'Choose a club, academy, or federation profile.');
                }

                $locations = json_decode(file_get_contents(resource_path('data/rwanda-locations.json')), true, flags: JSON_THROW_ON_ERROR);
                $province = collect($locations)->firstWhere('name', $this->input('province'));
                $district = collect($province['districts'] ?? [])->firstWhere('name', $this->input('district'));

                if (! $district) {
                    $validator->errors()->add('district', 'Choose a district in the selected province.');

                    return;
                }

                $sector = $this->input('sector');
                if ($sector && ! collect($district['sectors'] ?? [])->contains('name', $sector)) {
                    $validator->errors()->add('sector', 'Choose a sector in the selected district.');
                }
            },
        ];
    }

    /**
     * Details mapped onto Organization columns.
     *
     * @return array<string, mixed>
     */
    public function organizationAttributes(): array
    {
        $validated = $this->validated();

        return [
            'name' => $validated['name'],
            'type' => $validated['type'],
            'country' => $validated['country'] ?? 'Rwanda',
            'sports' => $validated['sports'],
            'province' => $validated['province'],
            'district' => $validated['district'],
            'sector' => $validated['sector'] ?? null,
            'founded' => $validated['founded'] ?? null,
            'description' => $validated['description'] ?? null,
            'age_groups' => $validated['ageGroups'],
            'schedule' => $validated['schedule'] ?? null,
            'facilities' => $validated['facilities'] ?? null,
            'contact_email' => $validated['contactEmail'] ?? null,
            'affiliation' => $validated['affiliation'] ?? null,
            'license_number' => $validated['licenseNumber'] ?? null,
        ];
    }
}
