<?php

use App\Exceptions\OtpException;
use App\Models\User;
use App\Services\Auth\AuthService;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\PersonalAccessToken;

beforeEach(function () {
    $this->service = new AuthService();
    $this->user = User::factory()->unverified()->create();
});

it('generates a 6-digit numeric OTP, keeping leading zeros', function () {
    foreach (range(1, 100) as $_) {
        expect($this->service->generateAndSaveOtp($this->user))->toMatch('/^\d{6}$/');
    }
});

it('stores only a hash of the OTP, never the plain code', function () {
    $otp = $this->service->generateAndSaveOtp($this->user);
    $stored = $this->user->fresh()->email_verification_code_hash;

    expect($stored)->not->toBe($otp)
        ->and(Hash::check($otp, $stored))->toBeTrue();
});

it('sets the expiry from config', function () {
    $this->freezeTime();
    config(['auth.email-verification_code_expires' => 15]);

    $this->service->generateAndSaveOtp($this->user);

    expect($this->user->fresh()->email_verification_expires_at->timestamp)
        ->toBe(now()->addMinutes(15)->timestamp);
});

it('replaces the previous OTP when a new one is generated', function () {
    $this->service->generateAndSaveOtp($this->user);
    $firstHash = $this->user->fresh()->email_verification_code_hash;

    $this->service->generateAndSaveOtp($this->user);

    expect($this->user->fresh()->email_verification_code_hash)->not->toBe($firstHash);
});

it('verifies the email and returns a real Sanctum token', function () {
    $otp = $this->service->generateAndSaveOtp($this->user);

    $token = $this->service->verifyEmailAndReturnAccessToken($this->user->email, $otp);

    $user = $this->user->fresh();
    expect($user->email_verified_at)->not->toBeNull()
        ->and($user->email_verification_code_hash)->toBeNull()
        ->and($user->email_verification_expires_at)->toBeNull()
        ->and(PersonalAccessToken::findToken($token)?->tokenable_id)->toEqual($user->id);
});

it('rejects a wrong OTP and leaves the user unverified', function () {
    $this->service->generateAndSaveOtp($this->user);

    expect(fn() => $this->service->verifyEmailAndReturnAccessToken($this->user->email, 'abcdef'))
        ->toThrow(OtpException::class, 'Invalid Email or OTP')
        ->and($this->user->fresh()->email_verified_at)->toBeNull()
        ->and($this->user->tokens()->count())->toBe(0);

});

it('gives the same error for an unknown email', function () {
    expect(fn () => $this->service->verifyEmailAndReturnAccessToken('nobody@example.com', '123456'))
        ->toThrow(OtpException::class, 'Invalid Email or OTP');
});

it('rejects an expired OTP', function () {
    config(['auth.email-verification_code_expires' => 30]);
    $otp = $this->service->generateAndSaveOtp($this->user);

    $this->travel(31)->minutes();

    expect(fn () => $this->service->verifyEmailAndReturnAccessToken($this->user->email, $otp))
        ->toThrow(OtpException::class, 'OTP has expired');
});

it('still accepts the OTP just before it expires', function () {
    config(['auth.email-verification_code_expires' => 30]);
    $otp = $this->service->generateAndSaveOtp($this->user);

    $this->travel(29)->minutes();

    expect($this->service->verifyEmailAndReturnAccessToken($this->user->email, $otp))->toBeString();
});

it('does not let an OTP be used twice', function () {
    $otp = $this->service->generateAndSaveOtp($this->user);
    $this->service->verifyEmailAndReturnAccessToken($this->user->email, $otp);

    expect(fn () => $this->service->verifyEmailAndReturnAccessToken($this->user->email, $otp))
        ->toThrow(OtpException::class, 'Invalid Email or OTP');
});
