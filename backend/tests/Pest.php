<?php

use App\Models\User;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\Validator;
use Tests\TestCase;

pest()->extend(TestCase::class)
    ->use(LazilyRefreshDatabase::class)
    ->in('Feature', 'Unit');

/** Returns the names of the fields that fail validation. */
function failedFields(array $rules, array $data): array
{
    return Validator::make($data, $rules)->errors()->keys();
}

/** Creates a real Sanctum token (what a logged-in client sends). */
function bearerFor(User $user): string
{
    return $user->createToken('access_token')->plainTextToken;
}
