<?php

namespace App\Http\Requests;

use App\Exceptions\ScoutNotApprovedException;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class DiscoverAthletesRequest extends FormRequest
{
    /**
     * The route middleware checks the role; this also requires scouts to be vetted.
     */
    public function authorize(): bool
    {
        return $this->user()?->canSearchAthletes() ?? false;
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
            'q' => ['nullable', 'string', 'max:80'],
            'sport' => ['nullable', Rule::in(array_keys(SaveAthleteDraftRequest::POSITIONS))],
            'positions' => ['nullable', 'array', 'max:12'],
            'positions.*' => ['string', 'max:12'],
            'province' => ['nullable', 'string', 'max:80'],
            'district' => ['nullable', 'string', 'max:80'],
            'sector' => ['nullable', 'string', 'max:80'],
            'age_min' => ['nullable', 'integer', 'between:8,25'],
            'age_max' => ['nullable', 'integer', 'between:8,25', 'gte:age_min'],
            'verified' => ['nullable', 'boolean'],
            'sort' => ['nullable', Rule::in(['relevance', 'rating'])],
            'per_page' => ['nullable', 'integer', 'between:1,50'],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }
}
