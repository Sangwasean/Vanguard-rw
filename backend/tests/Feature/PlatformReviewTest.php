<?php

use App\Enums\Role;
use App\Models\User;

it('keeps submitted disputes private and allows only administrators to close them', function () {
    $reporter = User::factory()->create();
    $admin = User::factory()->withRole(Role::SuperAdmin)->create();
    $path = '/api/v1/review-cases';

    $id = $this->withToken(bearerFor($reporter))->postJson($path, [
        'kind' => 'STAT_DISPUTE', 'subject' => '/matches/12', 'details' => 'The box score credits the goal to the wrong athlete.',
    ])->assertCreated()->json('data.id');
    $resolution = ['status' => 'RESOLVED', 'resolution' => 'The match organizer reviewed the box score.'];
    $this->patchJson("$path/$id", $resolution)->assertForbidden();
    resetAuth();
    $this->withToken(bearerFor(User::factory()->create()))->getJson($path)->assertJsonCount(0, 'data.data');
    resetAuth();
    $this->withToken(bearerFor($admin))->getJson($path)->assertJsonPath('data.data.0.id', $id);
    $this->patchJson("$path/$id", $resolution)->assertOk();
    $this->patchJson("$path/$id", $resolution)->assertConflict();
    resetAuth();
    $this->withToken(bearerFor($reporter))->getJson($path)->assertJsonPath('data.data.0.status', 'RESOLVED');
});
