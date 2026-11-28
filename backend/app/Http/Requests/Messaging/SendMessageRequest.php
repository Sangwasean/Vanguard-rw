<?php

namespace App\Http\Requests\Messaging;

use Illuminate\Foundation\Http\FormRequest;

class SendMessageRequest extends FormRequest
{
    /**
     * The controller authorizes against the conversation.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * A message is plain text, a trial invite, or both.
     *
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'body' => ['required_without:trial', 'nullable', 'string', 'max:1000'],
            'trial' => ['nullable', 'array:eventTitle,startsAt,venue'],
            'trial.eventTitle' => ['required_with:trial', 'string', 'max:120'],
            'trial.startsAt' => ['required_with:trial', 'date', 'after:now'],
            'trial.venue' => ['required_with:trial', 'string', 'max:120'],
        ];
    }

    /**
     * @return array{body?: string|null, trial_event_title?: string, trial_starts_at?: string, trial_venue?: string}
     */
    public function messageContent(): array
    {
        $trial = $this->validated('trial');
        $body = trim((string) $this->validated('body', ''));

        return array_filter([
            'body' => $body === '' ? null : $body,
            'trial_event_title' => $trial['eventTitle'] ?? null,
            'trial_starts_at' => $trial['startsAt'] ?? null,
            'trial_venue' => $trial['venue'] ?? null,
        ], fn (mixed $value): bool => $value !== null);
    }

    public function hasTrialInvite(): bool
    {
        return $this->filled('trial');
    }
}
