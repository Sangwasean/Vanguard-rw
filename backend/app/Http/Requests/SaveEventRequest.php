<?php

namespace App\Http\Requests;

use App\Enums\Role;
use App\Enums\RosterStatus;
use App\Models\AthleteProfile;
use App\Models\Event;
use App\Models\Organization;
use App\Models\User;
use App\Services\GameBoards\GameBoardRules;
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
            'venueName' => ['nullable', 'string', 'min:3', 'max:120'],
            'lat' => ['nullable', 'numeric', 'between:-2.9,-1.0'],
            'lng' => ['nullable', 'numeric', 'between:28.8,30.95'],
            'organizationSlug' => ['nullable', 'string', 'max:120'],
            'opponentOrganizationSlug' => [Rule::requiredIf($this->input('type') === 'MATCH'), 'nullable', 'string', 'max:120'],
            'registrarIds' => [Rule::requiredIf($this->input('type') === 'MATCH'), 'array', 'min:1'],
            'registrarIds.*' => ['integer', 'distinct', 'exists:users,id'],
            'lineups' => ['sometimes', 'array', 'max:100'],
            'lineups.*.organizationSlug' => ['required', 'string', 'max:120'],
            'lineups.*.athleteId' => ['required', 'integer', 'distinct', 'exists:athlete_profiles,id'],
            'lineups.*.jerseyNumber' => ['required', 'integer', 'between:1,99'],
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

                if ($this->input('type') === 'MATCH') {
                    // Matches are scored live on a game board, which exists for the team sports only.
                    if (! GameBoardRules::supports((string) $this->input('sport'))) {
                        $validator->errors()->add('sport', 'Matches can be set up for soccer, basketball, volleyball, handball and netball.');
                    }
                    if (! $this->hostingOrganization()) {
                        $validator->errors()->add('organizationSlug', 'Choose the first match participant.');
                    }
                    $opponent = $this->opponentOrganization();
                    if (! $opponent) {
                        $validator->errors()->add('opponentOrganizationSlug', 'Choose the opposing club or academy.');
                    } elseif ($opponent->is($this->hostingOrganization())) {
                        $validator->errors()->add('opponentOrganizationSlug', 'A match must be between two different organisations.');
                    } elseif ($this->hostingOrganization()
                        && ! $this->user()->mayArrangeMatch($this->hostingOrganization(), $opponent, $this->route('event') instanceof Event ? $this->route('event') : null)) {
                        $validator->errors()->add('organizationSlug', 'You can only set up matches for an organisation you are a registrar for.');
                    }

                    $this->validateMatchAssignments($validator, $opponent);
                } elseif ($this->filled('opponentOrganizationSlug')) {
                    $validator->errors()->add('opponentOrganizationSlug', 'Only a match can have an opposing organisation.');
                }

                if ($this->input('type') !== 'MATCH' && $this->filled('organizationSlug') && ! $this->hostingOrganization()) {
                    $validator->errors()->add('organizationSlug', 'Choose an academy or club you manage.');
                }

                if (($this->filled('lat') xor $this->filled('lng'))) {
                    $validator->errors()->add('pin', 'Choose both map coordinates or leave both empty to use the manually entered venue.');
                }
                if (! $this->filled('venueName') && ! ($this->filled('lat') && $this->filled('lng'))) {
                    $validator->errors()->add('venueName', 'Enter a venue name or select a location on the map.');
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

    private function validateMatchAssignments(Validator $validator, ?Organization $opponent): void
    {
        $host = $this->hostingOrganization();
        if (! $host || ! $opponent) {
            return;
        }

        $eligibleOrganizationIds = collect([$host->id, $opponent->id]);
        $eligibleRegistrarIds = User::query()
            ->where('account_type', Role::Registrar->value)
            ->pluck('users.id')
            ->map(fn ($id): int => (int) $id);

        foreach ($this->input('registrarIds', []) as $registrarId) {
            if (! $eligibleRegistrarIds->contains((int) $registrarId)) {
                $validator->errors()->add('registrarIds', 'Choose active registrar accounts.');
                break;
            }
        }

        $numbersByTeam = [];
        foreach ($this->input('lineups', []) as $index => $lineup) {
            $organization = Organization::query()->where('slug', $lineup['organizationSlug'] ?? null)->first();
            if (! $organization || ! $eligibleOrganizationIds->contains($organization->id)) {
                $validator->errors()->add("lineups.{$index}.organizationSlug", 'Choose one of the match participants for this lineup.');

                continue;
            }

            $number = (int) ($lineup['jerseyNumber'] ?? 0);
            if (isset($numbersByTeam[$organization->id][$number])) {
                $validator->errors()->add("lineups.{$index}.jerseyNumber", 'Jersey numbers must be unique within each team.');
            }
            $numbersByTeam[$organization->id][$number] = true;

            $athlete = AthleteProfile::query()
                ->whereKey($lineup['athleteId'] ?? 0)
                ->whereNotNull('published_at')
                ->whereHas('sports', fn ($query) => $query->where('sport', $this->input('sport')))
                ->whereHas('organizationRosterEntries', fn ($query) => $query
                    ->where('organization_id', $organization->id)
                    ->where('status', RosterStatus::Confirmed))
                ->exists();

            if (! $athlete) {
                $validator->errors()->add("lineups.{$index}.athleteId", 'Each lineup athlete must be published, play this sport, and have a confirmed place on that team roster.');
            }
        }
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
                && ($this->route('event') instanceof Event
                    ? $this->route('event')->assignedRegistrars()->whereKey($user->id)->exists() || $this->route('event')->isOrganizedBy($user)
                    : true));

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
            'venue_name' => $data['venueName'] ?? 'Map location',
            'opponent_organization_id' => $this->opponentOrganization()?->id,
            'lat' => $data['lat'] ?? null,
            'lng' => $data['lng'] ?? null,
        ];
    }

    /** @return list<int> */
    public function registrarIds(): array
    {
        return array_map('intval', $this->validated('registrarIds', []));
    }

    /** @return list<array{organizationSlug: string, athleteId: int, jerseyNumber: int}> */
    public function lineups(): array
    {
        return $this->validated('lineups', []);
    }
}
