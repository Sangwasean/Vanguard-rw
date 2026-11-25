<?php

namespace App\Exceptions;

use App\Exceptions\utils\ApiException;

class EmailNotVerifiedException extends ApiException
{
    public function __construct()
    {
        parent::__construct('Your email address is not verified.');
    }

    public function status(): int
    {
        return 403;
    }

    public function errorCode(): string
    {
        return 'EMAIL_NOT_VERIFIED';
    }

}
