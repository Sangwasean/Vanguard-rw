<?php

namespace App\Http\Requests;

use App\Enums\Role;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class SaveAthleteDraftRequest extends FormRequest
{
    public const POSITIONS = [
        'SOCCER' => ['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST'],
        'BASKETBALL' => ['PG', 'SG', 'SF', 'PF', 'C'],
        'VOLLEYBALL' => ['SETTER', 'OUTSIDE', 'MIDDLE', 'OPPOSITE', 'LIBERO'],
        'HANDBALL' => ['GK', 'WING', 'PIVOT', 'BACK'],
        'TENNIS' => [],
        'SWIMMING' => [],
        'NETBALL' => ['GS', 'GA', 'WA', 'C', 'WD', 'GD', 'GK'],
    ];

    public function authorize(): bool
    {
        return $this->user()?->hasVerifiedEmail() ?? false;
    }

    /**
     * Athlete owners supply their own physical and sport details. Registrar requests explicitly prohibit editing those
     * fields, so a club cannot overwrite what the family entered.
     */
    protected function requiresSportDetails(): bool
    {
        return false;
    }

    /**
     * Families must name their relationship to a minor. Registrars do not know it; the family adds it on confirmation.
     */
    protected function requiresGuardianRelationship(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $today = Carbon::today('Africa/Kigali')->toDateString();

        return [
            'firstName' => ['required', 'string', 'max:80'],
            'lastName' => ['required', 'string', 'max:80'],
            'dateOfBirth' => ['required', 'date_format:Y-m-d', 'before_or_equal:'.$today],
            'gender' => ['required', Rule::in(['MALE', 'FEMALE'])],
            'location' => ['required', 'array:province,district,sector,cell,village'],
            'location.province' => ['required', 'string', 'max:80'],
            'location.district' => ['required', 'string', 'max:80'],
            'location.sector' => ['nullable', 'string', 'max:80'],
            'location.cell' => ['nullable', 'string', 'max:80'],
            'location.village' => ['nullable', 'string', 'max:80'],
            'bio' => ['nullable', 'string', 'max:300'],
            'heightCm' => ['nullable', 'integer', 'between:80,250'],
            'weightKg' => ['nullable', 'numeric', 'between:20,250'],
            'sports' => ['required', 'array', 'list', 'min:1', 'max:7'],
            'sports.*' => ['required', 'array:sport,isPrimary,position,dominantSide,yearsPlaying,style'],
            'sports.*.sport' => ['required', 'distinct', Rule::in(array_keys(self::POSITIONS))],
            'sports.*.isPrimary' => ['required', 'boolean'],
            'sports.*.position' => ['nullable', 'string', 'max:12'],
            'sports.*.dominantSide' => ['nullable', Rule::in(['LEFT', 'RIGHT', 'BOTH'])],
            'sports.*.yearsPlaying' => ['nullable', 'integer', 'between:0,20'],
            'sports.*.style' => ['nullable', 'string', 'max:16'],
            'milestones' => ['sometimes', 'array', 'list', 'max:10'],
            'milestones.*' => ['required', 'array:title,sport,achievedOn,source'],
            'milestones.*.title' => ['required', 'string', 'max:100'],
            'milestones.*.sport' => ['required', Rule::in(array_keys(self::POSITIONS))],
            'milestones.*.achievedOn' => ['required', 'date_format:Y-m-d', 'before_or_equal:'.$today],
            'milestones.*.source' => ['nullable', 'string', 'max:100'],
            'guardianRelationship' => ['nullable', Rule::in(['parent', 'legal_guardian'])],
            'consent' => ['required', 'accepted'],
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
                $age = Carbon::parse($data['dateOfBirth'], 'Africa/Kigali')
                    ->diffInYears(Carbon::today('Africa/Kigali'));

                if ($age < 8 || $age >= 26) {
                    $validator->errors()->add('dateOfBirth', 'Enter a date of birth for an athlete aged 8 to 25.');
                }

                if ($this->requiresGuardianRelationship() && $this->user()?->hasRole(Role::Athlete) && $age < 18) {
                    $validator->errors()->add('dateOfBirth', 'Athlete accounts are for athletes aged 18 or over. Ask a parent or guardian to create the profile.');
                } elseif ($this->requiresGuardianRelationship() && ! $this->user()?->hasRole(Role::Athlete) && $age < 18 && empty($data['guardianRelationship'])) {
                    $validator->errors()->add('guardianRelationship', 'Choose your relationship to the athlete.');
                }

                $this->validateLocation($validator, $data['location']);
                $this->validateSports($validator, $data['sports'], $data['milestones'] ?? []);
            },
        ];
    }

    /**
     * @param  array{province: string, district: string, sector?: string|null, cell?: string|null, village?: string|null}  $location
     */
    private function validateLocation(Validator $validator, array $location): void
    {
        $locations = json_decode(file_get_contents(resource_path('data/rwanda-locations.json')), true, flags: JSON_THROW_ON_ERROR);
        $province = collect($locations)->firstWhere('name', $location['province']);
        $district = collect($province['districts'] ?? [])->firstWhere('name', $location['district']);

        if (! $district) {
            $validator->errors()->add('location.district', 'Choose a district in the selected province.');

            return;
        }

        if (empty($location['sector'])) {
            return;
        }

        $sector = collect($district['sectors'] ?? [])->firstWhere('name', $location['sector']);
        if (! $sector) {
            $validator->errors()->add('location.sector', 'Choose a sector in the selected district.');

            return;
        }

        if (empty($location['cell'])) {
            return;
        }

        $cell = collect($sector['cells'] ?? [])->firstWhere('name', $location['cell']);
        if (! $cell) {
            $validator->errors()->add('location.cell', 'Choose a cell in the selected sector.');

            return;
        }

        if (! empty($location['village']) && ! in_array($location['village'], $cell['villages'] ?? [], true)) {
            $validator->errors()->add('location.village', 'Choose a village in the selected cell.');
        }
    }

    /**
     * @param  list<array{sport: string, isPrimary: bool, position?: string|null, dominantSide?: string|null, style?: string|null}>  $sports
     * @param  list<array{sport: string}>  $milestones
     */
    private function validateSports(Validator $validator, array $sports, array $milestones): void
    {
        if (collect($sports)->where('isPrimary', true)->count() !== 1) {
            $validator->errors()->add('sports', 'Choose one main sport.');
        }

        foreach ($sports as $index => $entry) {
            $sport = $entry['sport'];
            $positions = self::POSITIONS[$sport];
            $position = $entry['position'] ?? null;
            $side = $entry['dominantSide'] ?? null;
            $style = $entry['style'] ?? null;
            $allowedSides = match ($sport) {
                'SOCCER' => ['LEFT', 'RIGHT', 'BOTH'],
                'HANDBALL', 'TENNIS' => ['LEFT', 'RIGHT'],
                default => [null],
            };
            $allowedStyles = match ($sport) {
                'SWIMMING' => ['FREESTYLE', 'BACKSTROKE', 'BREASTSTROKE', 'BUTTERFLY'],
                'TENNIS' => [null, 'ONE_HAND', 'TWO_HAND'],
                default => [null],
            };

            $optional = $this->requiresSportDetails() ? [] : [null];
            $allowedSides = array_merge($allowedSides, $optional);
            $allowedStyles = array_merge($allowedStyles, $optional);

            if (! in_array($position, array_merge($positions ?: [null], $optional), true)) {
                $validator->errors()->add("sports.$index.position", 'Choose a position for this sport.');
            }

            if (! in_array($side, $allowedSides, true)) {
                $validator->errors()->add("sports.$index.dominantSide", 'Choose a valid dominant side for this sport.');
            }

            if (! in_array($style, $allowedStyles, true)) {
                $validator->errors()->add("sports.$index.style", 'Choose a valid style for this sport.');
            }
        }

        foreach ($milestones as $index => $milestone) {
            if (! in_array($milestone['sport'], array_column($sports, 'sport'), true)) {
                $validator->errors()->add("milestones.$index.sport", 'Choose one of the athlete’s sports.');
            }
        }
    }
}
