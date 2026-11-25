<?php

use App\Http\Requests\Auth\ChangePasswordRequest;

beforeEach(function () {
    $this->rules = (new ChangePasswordRequest())->rules();
});

it('requires current and new password', function () {
    expect(failedFields($this->rules, []))->toEqualCanonicalizing(['current_password', 'new_password']);
});

it('accepts strong new passwords', function (string $password) {
    expect(failedFields($this->rules, ['new_password' => $password]))->not->toContain('new_password');
})->with('strong passwords');

it('rejects weak new passwords', function (string $password) {
    expect(failedFields($this->rules, ['new_password' => $password]))->toContain('new_password');
})->with('weak passwords');
