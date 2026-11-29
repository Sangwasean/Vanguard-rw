<?php

namespace App\Exceptions;

use App\Exceptions\utils\ApiException;

class VerificationAlreadyPendingException extends ApiException
{
    public function __construct()
    {
        parent::__construct('An ID document for this athlete is already waiting for review.');
    }

    public function status(): int
    {
        return 409;
    }

    public function errorCode(): string
    {
        return 'VERIFICATION_ALREADY_PENDING';
    }
}
