<?php

namespace App\Http\Requests;

use App\Enums\Role;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * The public part of a coach's profile.
 */
class SaveCoachProfileRequest extends FormRequest
{
    /** @var array<string, list<string>> */
    private const COACH_TYPES = [
        'SOCCER' => ['HEAD_COACH', 'ASSISTANT_COACH', 'PERSONAL_COACH', 'STRENGTH_CONDITIONING_COACH', 'YOUTH_DEVELOPMENT_COACH', 'GOALKEEPER_COACH', 'TACTICAL_VIDEO_ANALYST'],
        'BASKETBALL' => ['HEAD_COACH', 'ASSISTANT_COACH', 'PERSONAL_COACH', 'STRENGTH_CONDITIONING_COACH', 'YOUTH_DEVELOPMENT_COACH', 'GOALKEEPER_COACH', 'TACTICAL_VIDEO_ANALYST'],
        'HANDBALL' => ['HEAD_COACH', 'ASSISTANT_COACH', 'PERSONAL_COACH', 'STRENGTH_CONDITIONING_COACH', 'YOUTH_DEVELOPMENT_COACH', 'GOALKEEPER_COACH', 'TACTICAL_VIDEO_ANALYST'],
        'SWIMMING' => ['PERSONAL_COACH', 'DRYLAND'],
        'TENNIS' => ['HEAD_COACH', 'ASSISTANT_COACH', 'PERSONAL_COACH', 'STRENGTH_CONDITIONING_COACH', 'YOUTH_DEVELOPMENT_COACH', 'TACTICAL_VIDEO_ANALYST'],
        'VOLLEYBALL' => ['HEAD_COACH', 'ASSISTANT_COACH', 'PERSONAL_COACH', 'STRENGTH_CONDITIONING_COACH', 'YOUTH_DEVELOPMENT_COACH', 'TACTICAL_VIDEO_ANALYST'],
        'NETBALL' => ['HEAD_COACH', 'ASSISTANT_COACH', 'PERSONAL_COACH', 'STRENGTH_CONDITIONING_COACH', 'YOUTH_DEVELOPMENT_COACH', 'TACTICAL_VIDEO_ANALYST'],
    ];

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
            'sports' => ['required', 'array', 'list', 'min:1', 'max:7'],
            'sports.*' => ['required', 'distinct', Rule::in(array_keys(SaveAthleteDraftRequest::POSITIONS))],
            'coachingTypes' => ['present', 'array', 'list', 'max:7'],
            'coachingTypes.*' => ['required', 'array:sport,types'],
            'coachingTypes.*.sport' => ['required', 'distinct', Rule::in(array_keys(SaveAthleteDraftRequest::POSITIONS))],
            'coachingTypes.*.types' => ['required', 'array', 'list', 'min:1', 'max:7'],
            'coachingTypes.*.types.*' => ['required', 'string', 'distinct', 'max:40'],
            'yearsExperience' => ['nullable', 'integer', 'min:0', 'max:60'],
            'qualifications' => ['nullable', 'string', 'max:160'],
        ];
    }

    /** @return array<callable(Validator): void> */
    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $data = $validator->validated();
            $detailsBySport = collect($data['coachingTypes'])->keyBy('sport');

            foreach ($data['sports'] as $sport) {
                if (! $detailsBySport->has($sport)) {
                    $validator->errors()->add('coachingTypes', "Choose at least one coaching role for {$sport}.");

                    continue;
                }
            }

            foreach ($data['coachingTypes'] as $index => $entry) {
                if (! in_array($entry['sport'], $data['sports'], true)) {
                    $validator->errors()->add("coachingTypes.{$index}.sport", 'Choose a sport from the list above.');
                }

                $allowed = self::COACH_TYPES[$entry['sport']] ?? [];
                foreach ($entry['types'] as $type) {
                    if (! in_array($type, $allowed, true)) {
                        $validator->errors()->add("coachingTypes.{$index}.types", 'Choose a coaching role available for this sport.');

                        break;
                    }
                }
            }
        }];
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
            'coaching_types' => $validated['coachingTypes'],
            'years_experience' => $validated['yearsExperience'] ?? null,
            'qualifications' => $validated['qualifications'] ?? null,
        ];
    }
}
