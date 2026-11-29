<?php

namespace App\Http\Requests\Messaging;

use Illuminate\Foundation\Http\FormRequest;

class SendContactRequestRequest extends FormRequest
{
    /**
     * The controller authorizes against the athlete profile.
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
        return [
            'message' => ['required', 'string', 'min:10', 'max:500'],
            'trial' => ['nullable', 'array:eventTitle,startsAt,venue'],
            'trial.eventTitle' => ['required_with:trial', 'string', 'max:120'],
            'trial.startsAt' => ['required_with:trial', 'date', 'after:now'],
            'trial.venue' => ['required_with:trial', 'string', 'max:120'],
        ];
    }
}
