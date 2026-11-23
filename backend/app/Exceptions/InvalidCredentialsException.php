<?php

namespace App\Exceptions;

use App\Exceptions\utils\ApiException;

class InvalidCredentialsException extends ApiException
{
    public function __construct()
    {
        parent::__construct('Invalid email or password.');
    }

    public function status(): int
    {
        return 401;
    }

    public function errorCode(): string
    {
        return 'INVALID_CREDENTIALS';
    }
}
