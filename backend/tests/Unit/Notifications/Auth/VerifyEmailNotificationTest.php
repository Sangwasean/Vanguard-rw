<?php

use App\Models\User;
use App\Notifications\Auth\VerifyEmailNotification;
use Illuminate\Contracts\Queue\ShouldQueue;

it('is queued and sent by mail', function () {
    $notification = new VerifyEmailNotification('123456');

    expect($notification)->toBeInstanceOf(ShouldQueue::class)
        ->and($notification->via(new User()))->toBe(['mail']);
});

it('builds the mail with the code, app name and expiry', function () {
    config(['app.name' => 'Vanguard', 'auth.email-verification_code_expires' => 20]);

    $mail = (new VerifyEmailNotification('123456'))->toMail(new User());

    expect($mail->subject)->toBe('Verify your email address')
        ->and($mail->viewData)->toBe([
            'code' => '123456',
            'expiresInMinutes' => 20,
            'appName' => 'Vanguard',
        ]);
});

it('renders the html and text emails with the code', function () {
    $mail = (new VerifyEmailNotification('123456'))->toMail(new User());

    foreach ($mail->view as $view) {
        expect(view($view, $mail->viewData)->render())->toContain('123456');
    }
});
