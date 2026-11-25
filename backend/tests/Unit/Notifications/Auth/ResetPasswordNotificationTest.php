<?php

use App\Models\User;
use App\Notifications\Auth\ResetPasswordNotification;
use Illuminate\Contracts\Queue\ShouldQueue;

beforeEach(function () {
    config([
        'app.name' => 'Vanguard',
        'app.frontend_url' => 'https://app.example.com/',
        'auth.passwords.users.expire' => 45,
    ]);
    $this->user = new User(['email' => 'jane@example.com']);
});

it('is queued and sent by mail', function () {
    $notification = new ResetPasswordNotification('tok123');

    expect($notification)->toBeInstanceOf(ShouldQueue::class)
        ->and($notification->via($this->user))->toBe(['mail']);
});

it('puts the token and email in the URL fragment, not the query string', function () {
    $mail = (new ResetPasswordNotification('tok123'))->toMail($this->user);

    expect($mail->viewData['resetUrl'])
        ->toBe('https://app.example.com/reset-password#token=tok123&email=jane%40example.com')
        ->not->toContain('?');
});

it('passes the expiry and app name to the views', function () {
    $mail = (new ResetPasswordNotification('tok123'))->toMail($this->user);

    expect($mail->subject)->toBe('Reset your password')
        ->and($mail->viewData['expiresInMinutes'])->toBe(45)
        ->and($mail->viewData['appName'])->toBe('Vanguard');
});

it('renders the html and text emails', function () {
    $mail = (new ResetPasswordNotification('tok123'))->toMail($this->user);

    foreach ($mail->view as $view) {
        expect(view($view, $mail->viewData)->render())->toContain('45');
    }
});
