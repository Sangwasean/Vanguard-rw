<?php

namespace App\Exceptions;

use App\Exceptions\utils\ApiException;
use Exception;

class PasswordResetException extends ApiException
{
    public function __construct()
    {
        parent::__construct('The password reset link is invalid or has expired.');
    }

    public function status(): int
    {
        return 422;
    }

    public function errorCode(): string
    {
        return 'INVALID_RESET_TOKEN';
    }
}
