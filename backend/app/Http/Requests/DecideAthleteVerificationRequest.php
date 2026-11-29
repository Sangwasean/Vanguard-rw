<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

class DecideAthleteVerificationRequest extends FormRequest
{
    /**
     * Role checks happen in the route middleware.
     */
    public function authorize(): bool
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
            'decision' => ['required', Rule::in(['approve', 'reject'])],
            'document_date_of_birth' => ['required_if:decision,approve', 'nullable', 'date_format:Y-m-d', 'before_or_equal:'.$today],
            'reason' => ['required_if:decision,reject', 'nullable', 'string', 'max:300'],
        ];
    }
}
