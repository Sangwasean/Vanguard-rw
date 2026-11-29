<?php

namespace App\Exceptions;

use App\Exceptions\utils\ApiException;

class ScoutApplicationLockedException extends ApiException
{
    public function __construct(string $message = 'This scout application has already been reviewed.')
    {
        parent::__construct($message);
    }

    public function status(): int
    {
        return 409;
    }

    public function errorCode(): string
    {
        return 'SCOUT_APPLICATION_LOCKED';
    }
}
