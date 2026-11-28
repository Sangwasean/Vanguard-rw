<?php

namespace App\Http\Requests;

use App\Enums\VerificationDocumentType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SubmitAthleteVerificationRequest extends FormRequest
{
    /**
     * Only the profile owner may submit; checked against the athlete policy.
     */
    public function authorize(): bool
    {
        return $this->user()?->can('update', $this->route('athlete')) ?? false;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'document_type' => ['required', Rule::enum(VerificationDocumentType::class)],
            'document' => ['required', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'extensions:jpg,jpeg,png,webp,pdf', 'max:5120'],
        ];
    }
}
