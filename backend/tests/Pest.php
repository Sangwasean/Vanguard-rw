<?php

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
