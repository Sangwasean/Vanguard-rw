<?php

namespace App\Http\Requests;

use App\Exceptions\ScoutNotApprovedException;
use App\Services\Rankings\RankingService;
use App\Services\Rankings\SportStatistics;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RankingsRequest extends FormRequest
{
    /**
     * The route middleware checks the role; this also requires scouts to be vetted.
     */
    public function authorize(): bool
    {
        return $this->user()?->canViewTalent() ?? false;
    }

    protected function failedAuthorization(): void
    {
        throw new ScoutNotApprovedException;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'sport' => ['required', Rule::in(array_keys(SportStatistics::definitions()))],
            'age_group' => ['nullable', Rule::in(array_keys(RankingService::AGE_GROUPS))],
            'gender' => ['nullable', Rule::in(['MALE', 'FEMALE'])],
            'district' => ['nullable', 'string', 'max:80'],
            'season' => ['nullable', 'string', 'regex:/^\d{4}$/'],
            'q' => ['nullable', 'string', 'max:80'],
            'club' => ['nullable', 'string', 'max:140'],
            'verified' => ['nullable', 'boolean'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', Rule::in([10, 25, 50])],
        ];
    }
}
