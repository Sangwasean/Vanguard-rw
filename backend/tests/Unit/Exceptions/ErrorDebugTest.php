<?php

use App\Exceptions\EmailVerificationException;
use App\Exceptions\utils\ErrorDebug;
use App\Services\Auth\AuthService;

it('reports the root cause, not the wrapper exception', function () {
    $wrapper = new RuntimeException('outer', 0, new LogicException('inner'));

    $info = ErrorDebug::describe($wrapper);

    expect($info)->toHaveKeys(['exception', 'message', 'thrown_at', 'app_trace'])
        ->and($info['exception'])->toBe(LogicException::class)
        ->and($info['message'])->toBe('inner')
        ->and($info['thrown_at'])->toContain('ErrorDebugTest.php');
});

it('keeps only frames from app/ and routes/', function () {
    $frames = [];

    try {
        (new AuthService())->verifyEmailToken(str_repeat('a', 64));
    } catch (EmailVerificationException $e) {
        $frames = ErrorDebug::describe($e)['app_trace'];
    }

    $frames = array_map(fn (string $frame) => str_replace('\\', '/', $frame), $frames);

    expect($frames)->not->toBeEmpty()
        ->and($frames[0])->toStartWith('app/Services/Auth/AuthService.php:');

    foreach ($frames as $frame) {
        expect($frame)->toMatch('#^(app|routes)/#');
    }
});
