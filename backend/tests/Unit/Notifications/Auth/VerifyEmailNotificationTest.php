<?php

use App\Models\User;
use App\Notifications\Auth\VerifyEmailNotification;
use App\Notifications\Channels\MailpitChannel;
use Illuminate\Contracts\Queue\ShouldQueue;

it('is queued and sent by mail', function () {
    $notification = new VerifyEmailNotification(str_repeat('a', 64));

    expect($notification)->toBeInstanceOf(ShouldQueue::class)
        ->and($notification->via(new User))->toBe(['mail']);
});

it('adds a Mailpit copy when local mail capture is enabled', function () {
    config(['mail.mailpit_copy_enabled' => true]);

    $notification = new VerifyEmailNotification(str_repeat('a', 64));
    $mailpitCopy = $notification->toMailpit(new User);

    expect($notification->via(new User))
        ->toBe(['mail', MailpitChannel::class])
        ->and($mailpitCopy->mailer)->toBe('mailpit');
});

it('builds the verification link with an expiring token', function () {
    config([
        'app.name' => 'Vanguard',
        'auth.frontend_url' => 'https://vanguard.example',
        'auth.email_verification_token_expires' => 60,
    ]);
    $token = str_repeat('a', 64);

    $mail = (new VerifyEmailNotification($token))->toMail(new User);

    expect($mail->subject)->toBe('Confirm your Vanguard email address')
        ->and($mail->viewData)->toBe([
            'verificationUrl' => 'https://vanguard.example/verify-email#token='.$token,
            'expiresInMinutes' => 60,
            'appName' => 'Vanguard',
        ]);
});

it('renders the link and never renders a verification code', function () {
    $mail = (new VerifyEmailNotification(str_repeat('b', 64)))->toMail(new User);

    foreach ($mail->view as $view) {
        $rendered = view($view, $mail->viewData)->render();
        expect($rendered)->toContain('/verify-email#token=')
            ->and($rendered)->toContain('Confirm your email address')
            ->and($rendered)->not->toContain('verification code');
    }
});
