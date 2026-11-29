<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * A scanned QR token, or the 6-character backup code typed at the gate.
 */
class CheckInRequest extends FormRequest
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
            'token' => ['required_without:code', 'nullable', 'string', 'max:200'],
            'code' => ['required_without:token', 'nullable', 'string', 'size:6'],
            'method' => ['nullable', 'in:scan,manual'],
        ];
    }
}
