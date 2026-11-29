<?php

use Illuminate\Support\Facades\Route;

it('returns problem+json for unknown routes', function () {
    $this->getJson('/api/v1/does-not-exist')
        ->assertNotFound()
        ->assertHeader('Content-Type', 'application/problem+json')
        ->assertJsonStructure(['timestamp', 'status', 'title', 'detail', 'code'])
        ->assertJson(['status' => 404, 'title' => 'Not Found', 'code' => 'NOT_FOUND']);
});

it('returns JSON errors for /api routes even without an Accept header', function () {
    $this->get('/api/v1/does-not-exist')
        ->assertNotFound()
        ->assertJsonPath('code', 'NOT_FOUND');
});

it('returns 405 with an Allow header for a wrong method', function () {
    $response = $this->getJson('/api/v1/auth/login');

    $response->assertStatus(405)->assertJsonPath('code', 'METHOD_NOT_ALLOWED');
    expect($response->headers->get('Allow'))->toContain('POST');
});

it('returns the validation error shape', function () {
    $this->postJson('/api/v1/auth/register', [])
        ->assertStatus(422)
        ->assertJsonPath('code', 'VALIDATION_FAILED')
        ->assertJsonPath('title', 'Unprocessable Content')
        ->assertJsonValidationErrors(['email', 'password']);
})->skip(fn () => false);

it('returns the authentication-required shape', function () {
    $this->getJson('/api/v1/me')
        ->assertUnauthorized()
        ->assertJsonPath('code', 'AUTHENTICATION_REQUIRED');
});

it('hides internals on unexpected errors when debug is off', function () {
    config(['app.debug' => false]);
    Route::get('/api/v1/boom', fn () => throw new RuntimeException('secret detail'));

    $response = $this->getJson('/api/v1/boom')
        ->assertStatus(500)
        ->assertJsonPath('code', 'INTERNAL_SERVER_ERROR')
        ->assertJsonMissingPath('debug');

    expect($response->getContent())->not->toContain('secret detail');
});

it('adds debug details on unexpected errors when debug is on', function () {
    config(['app.debug' => true]);
    Route::get('/api/v1/boom', fn () => throw new RuntimeException('secret detail'));

    $this->getJson('/api/v1/boom')
        ->assertStatus(500)
        ->assertJsonPath('debug.exception', RuntimeException::class)
        ->assertJsonStructure(['debug' => ['exception', 'message', 'thrown_at', 'app_trace']]);
});
