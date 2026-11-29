<?php

namespace App\Http\Requests;

use App\Enums\ContactTopic;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SubmitContactMessageRequest extends FormRequest
{
    /**
     * Anyone may contact the team; the route is rate limited.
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
            'topic' => ['required', Rule::enum(ContactTopic::class)],
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:160'],
            'phone' => ['nullable', 'string', 'max:32', 'regex:/^[0-9+()\s.-]{6,32}$/'],
            'organization' => ['nullable', 'string', 'max:120'],
            'message' => ['required', 'string', 'min:15', 'max:1000'],
            /** Honeypot: real people never see or fill this field. */
            'website' => ['prohibited'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'message.min' => 'Please provide at least 15 characters so our team can help.',
            'website.prohibited' => 'Your message could not be sent.',
        ];
    }
}
