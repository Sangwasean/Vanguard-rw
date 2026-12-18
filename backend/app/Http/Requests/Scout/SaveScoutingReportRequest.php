<?php

namespace App\Http\Requests\Scout;

use App\Enums\ScoutingRecommendation;
use App\Http\Requests\SaveAthleteDraftRequest;
use App\Models\ScoutingReport;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * A scouting report: what the scout watched, their 1 to 10 ratings, and their conclusion.
 */
class SaveScoutingReportRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->canViewTalent();
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $creating = $this->isMethod('post');
        $required = $creating ? 'required' : 'sometimes';

        return [
            'athlete_profile_id' => [$creating ? 'required' : 'prohibited', 'integer'],
            'event_id' => ['nullable', 'integer', Rule::exists('events', 'id')],
            'sport' => [$required, 'string', Rule::in(array_keys(SaveAthleteDraftRequest::POSITIONS))],
            'position' => ['nullable', 'string', 'max:40'],
            'observed_on' => [$required, 'date', 'before_or_equal:today'],
            'ratings' => [$required, 'array', 'min:1'],
            'ratings.*' => ['integer', 'between:'.ScoutingReport::MIN_RATING.','.ScoutingReport::MAX_RATING],
            'strengths' => ['nullable', 'string', 'max:2000'],
            'weaknesses' => ['nullable', 'string', 'max:2000'],
            'summary' => [$required, 'string', 'min:10', 'max:3000'],
            'recommendation' => [$required, Rule::enum(ScoutingRecommendation::class)],
        ];
    }

    /** Ratings may only use the known attributes, and a position must belong to the sport. */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $unknown = array_diff(array_keys((array) $this->input('ratings', [])), ScoutingReport::ATTRIBUTES);
                if ($unknown !== []) {
                    $validator->errors()->add('ratings', 'Unknown rating: '.implode(', ', $unknown).'.');
                }

                $sport = $this->input('sport');
                $position = $this->input('position');
                $positions = SaveAthleteDraftRequest::POSITIONS[$sport] ?? null;
                if ($position && $positions !== null && $positions !== [] && ! in_array($position, $positions, true)) {
                    $validator->errors()->add('position', 'Choose a position for this sport.');
                }
            },
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'ratings.min' => 'Rate at least one attribute.',
            'ratings.*.between' => 'Ratings go from '.ScoutingReport::MIN_RATING.' to '.ScoutingReport::MAX_RATING.'.',
            'observed_on.before_or_equal' => 'The date you watched the athlete cannot be in the future.',
            'summary.min' => 'Write a short summary of what you saw.',
        ];
    }
}
