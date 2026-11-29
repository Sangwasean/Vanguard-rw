<?php

namespace App\Http\Requests;

use App\Models\AthleteProfile;
use App\Models\AthleteStatLine;
use App\Services\Rankings\RankingService;
use App\Services\Rankings\SportStatistics;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * A registrar's season statistics for one of the athlete's sports.
 */
class SaveAthleteStatsRequest extends FormRequest
{
    /**
     * Only a registrar of the athlete's organisation may record statistics.
     */
    public function authorize(): bool
    {
        return $this->user()?->can('create', [AthleteStatLine::class, $this->route('athlete')]) ?? false;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var AthleteProfile $athlete */
        $athlete = $this->route('athlete');
        $sports = $athlete->sports()->pluck('sport')->all();
        $sport = $this->input('sport');

        return [
            'sport' => ['required', 'string', Rule::in($sports)],
            'season' => ['required', 'digits:4', 'integer', 'between:2000,'.RankingService::currentSeason()],
            'metrics' => ['required', 'array'],
            ...(is_string($sport) && in_array($sport, $sports, true) ? SportStatistics::rules($sport) : []),
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'sport.in' => 'Choose one of the athlete’s sports.',
            'season.between' => 'Enter a season between 2000 and this year.',
            'season.digits' => 'Enter the season as a year, for example 2026.',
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

                foreach (SportStatistics::consistencyErrors($this->input('sport'), (array) $this->input('metrics')) as $field => $message) {
                    $validator->errors()->add($field, $message);
                }
            },
        ];
    }
}
