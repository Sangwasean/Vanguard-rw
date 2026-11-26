<?php

namespace App\Exceptions;

use App\Exceptions\utils\ApiException;

class EmailVerificationException extends ApiException
{
    public function __construct()
    {
        parent::__construct('This verification link is invalid, expired, or already used. Request a new link to continue.');
    }

    public function status(): int
    {
        return 422;
    }

    public function errorCode(): string
    {
        return 'INVALID_VERIFICATION_TOKEN';
    }
}
