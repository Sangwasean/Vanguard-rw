<?php

namespace App\Http\Requests;

use App\Enums\Role;
use App\Models\Event;
use App\Models\Organization;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * The payload the event form sends (frontend `toEventPayload`). Authorization happens in the controller policy check.
 */
class SaveEventRequest extends FormRequest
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
        return [
            'type' => ['required', Rule::in(Event::TYPES)],
            'visibility' => ['required', Rule::in(['PUBLIC', 'INVITE_ONLY'])],
            'sport' => ['required', Rule::in(array_keys(SaveAthleteDraftRequest::POSITIONS))],
            'title' => ['required', 'string', 'min:5', 'max:80'],
            'description' => ['required', 'string', 'min:20', 'max:600'],
            'startsAt' => ['required', 'date', 'after:now'],
            'endsAt' => ['required', 'date', 'after:startsAt'],
            'registrationDeadline' => ['nullable', 'date', 'before_or_equal:startsAt'],
            'feeRwf' => ['required', 'integer', 'between:0,500000'],
            'capacity' => ['required', 'integer', 'between:1,5000'],
            'minAge' => ['required', 'integer', 'between:5,25'],
            'maxAge' => ['required', 'integer', 'between:5,25', 'gte:minAge'],
            'gender' => ['nullable', Rule::in(['MALE', 'FEMALE'])],
            'hostName' => ['required', 'string', 'max:120'],
            'location' => ['required', 'array:province,district,sector'],
            'location.province' => ['required', 'string', 'max:80'],
            'location.district' => ['required', 'string', 'max:80'],
            'location.sector' => ['nullable', 'string', 'max:80'],
            'venueName' => ['required', 'string', 'min:3', 'max:120'],
            'lat' => ['required', 'numeric', 'between:-2.9,-1.0'],
            'lng' => ['required', 'numeric', 'between:28.8,30.95'],
            'organizationSlug' => ['nullable', 'string', 'max:120'],
            'opponentOrganizationSlug' => [Rule::requiredIf($this->input('type') === 'MATCH'), 'nullable', 'string', 'max:120'],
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

                if (($this->input('type') === 'MATCH' || $this->filled('organizationSlug')) && ! $this->hostingOrganization()) {
                    $validator->errors()->add('organizationSlug', 'Choose an academy or club you manage.');
                }

                if ($this->input('type') === 'MATCH') {
                    $opponent = $this->opponentOrganization();
                    if (! $opponent) {
                        $validator->errors()->add('opponentOrganizationSlug', 'Choose the opposing club or academy.');
                    } elseif ($opponent->is($this->hostingOrganization())) {
                        $validator->errors()->add('opponentOrganizationSlug', 'A match must be between two different organisations.');
                    }
                } elseif ($this->filled('opponentOrganizationSlug')) {
                    $validator->errors()->add('opponentOrganizationSlug', 'Only a match can have an opposing organisation.');
                }

                $location = $this->input('location');
                $locations = json_decode(file_get_contents(resource_path('data/rwanda-locations.json')), true, flags: JSON_THROW_ON_ERROR);
                $province = collect($locations)->firstWhere('name', $location['province']);
                $district = collect($province['districts'] ?? [])->firstWhere('name', $location['district']);

                if (! $district) {
                    $validator->errors()->add('location.district', 'Choose a district in the selected province.');

                    return;
                }

                if (! empty($location['sector']) && ! collect($district['sectors'] ?? [])->contains('name', $location['sector'])) {
                    $validator->errors()->add('location.sector', 'Choose a sector in the selected district.');
                }
            },
        ];
    }

    /**
     * The organization the event is hosted as, when the signed-in user administers it (platform admins may pick any).
     */
    public function hostingOrganization(): ?Organization
    {
        $slug = $this->input('organizationSlug');

        if (! is_string($slug) || $slug === '') {
            return null;
        }

        $organization = Organization::where('slug', $slug)->first();
        $user = $this->user();

        if (! $organization || ! $user) {
            return null;
        }

        $mayRepresentOrganization = $user->hasRole(Role::SuperAdmin)
            || $organization->isAdministeredBy($user)
            || ($this->input('type') === 'MATCH'
                && $user->hasRole(Role::Registrar)
                && $user->registrarOrganizations()->whereKey($organization->id)->exists());

        return $mayRepresentOrganization ? $organization : null;
    }

    public function opponentOrganization(): ?Organization
    {
        $slug = $this->input('opponentOrganizationSlug');
        if (! is_string($slug) || $slug === '') {
            return null;
        }

        return Organization::query()->where('slug', $slug)->first();
    }

    /**
     * Maps the camelCase payload onto event columns.
     *
     * @return array<string, mixed>
     */
    public function eventAttributes(): array
    {
        $data = $this->validated();

        return [
            'type' => $data['type'],
            'visibility' => $data['visibility'],
            'sport' => $data['sport'],
            'title' => $data['title'],
            'description' => $data['description'],
            'starts_at' => $data['startsAt'],
            'ends_at' => $data['endsAt'],
            'registration_deadline' => $data['registrationDeadline'] ?? null,
            'fee_rwf' => $data['feeRwf'],
            'capacity' => $data['capacity'],
            'min_age' => $data['minAge'],
            'max_age' => $data['maxAge'],
            'gender' => $data['gender'] ?? null,
            'host_name' => $data['hostName'],
            'province' => $data['location']['province'],
            'district' => $data['location']['district'],
            'sector' => $data['location']['sector'] ?? null,
            'venue_name' => $data['venueName'],
            'lat' => $data['lat'],
            'lng' => $data['lng'],
            'opponent_organization_id' => $this->opponentOrganization()?->id,
        ];
    }
}
