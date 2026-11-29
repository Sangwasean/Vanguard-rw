<?php

namespace App\Exceptions;

use App\Exceptions\utils\ApiException;

class VerificationAlreadyDecidedException extends ApiException
{
    public function __construct()
    {
        parent::__construct('This verification has already been reviewed.');
    }

    public function status(): int
    {
        return 409;
    }

    public function errorCode(): string
    {
        return 'VERIFICATION_ALREADY_DECIDED';
    }
}
