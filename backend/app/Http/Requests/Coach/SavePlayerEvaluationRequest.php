<?php

namespace App\Http\Requests\Coach;

use App\Http\Requests\SaveAthleteDraftRequest;
use App\Models\PlayerEvaluation;
use App\Models\ScoutingReport;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * A coach's evaluation: 1 to 10 scores on at least three attributes, each with the evidence behind it.
 * Authorisation happens in the controller, which knows the athlete.
 */
class SavePlayerEvaluationRequest extends FormRequest
{
    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $required = $this->isMethod('post') ? 'required' : 'sometimes';

        return [
            'sport' => [$required, 'string', Rule::in(array_keys(SaveAthleteDraftRequest::POSITIONS))],
            'position' => ['nullable', 'string', 'max:10'],
            'evaluated_on' => [$required, 'date', 'before_or_equal:today'],
            'period' => ['nullable', 'string', 'max:60'],
            'event_id' => ['nullable', 'integer', Rule::exists('events', 'id')],
            'ratings' => [$required, 'array', 'min:'.PlayerEvaluation::MIN_RATED],
            'ratings.*' => ['array:score,evidence'],
            'ratings.*.score' => ['required', 'integer', 'between:'.ScoutingReport::MIN_RATING.','.ScoutingReport::MAX_RATING],
            'ratings.*.evidence' => ['required', 'string', 'min:5', 'max:300'],
            'strengths' => ['nullable', 'string', 'max:2000'],
            'areas_to_improve' => ['nullable', 'string', 'max:2000'],
            'summary' => [$required, 'string', 'min:10', 'max:3000'],
            'shared_with_scouts' => ['sometimes', 'boolean'],
        ];
    }

    /** Ratings may only use the known attributes, and a position must belong to the sport. */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $unknown = array_diff(array_keys((array) $this->input('ratings', [])), PlayerEvaluation::ATTRIBUTES);
                if ($unknown !== []) {
                    $validator->errors()->add('ratings', 'Unknown rating: '.implode(', ', $unknown).'.');
                }

                $positions = SaveAthleteDraftRequest::POSITIONS[$this->input('sport')] ?? null;
                $position = $this->input('position');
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
            'ratings.min' => 'Rate at least '.PlayerEvaluation::MIN_RATED.' attributes.',
            'ratings.*.score.between' => 'Scores go from '.ScoutingReport::MIN_RATING.' to '.ScoutingReport::MAX_RATING.'.',
            'ratings.*.evidence.required' => 'Give the evidence for every score: what you saw and when.',
            'ratings.*.evidence.min' => 'Give the evidence for every score: what you saw and when.',
            'evaluated_on.before_or_equal' => 'The evaluation date cannot be in the future.',
            'summary.min' => 'Write a short summary.',
        ];
    }
}
