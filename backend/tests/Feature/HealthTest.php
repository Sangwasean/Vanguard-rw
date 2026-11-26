<?php

it('reports the API as up', function () {
    $this->getJson('/api/v1/health')
        ->assertOk()
        ->assertExactJson(['message' => 'Vanguard API-v1 up and running...']);
});

it('exposes the framework health check', function () {
    $this->get('/up')->assertOk();
});
