<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Check-ins recorded on a phone while offline, sent in one batch when the signal returns.
 */
class SyncCheckInsRequest extends FormRequest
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
            'checkIns' => ['required', 'array', 'list', 'min:1', 'max:500'],
            'checkIns.*.registrationId' => ['required', 'integer'],
            'checkIns.*.at' => ['required', 'date', 'before_or_equal:'.now()->addMinutes(5)->toIso8601String()],
            'checkIns.*.method' => ['required', 'in:scan,manual'],
        ];
    }
}
