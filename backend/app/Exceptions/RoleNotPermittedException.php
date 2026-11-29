<?php

namespace App\Exceptions;

use App\Exceptions\utils\ApiException;

class RoleNotPermittedException extends ApiException
{
    public function __construct()
    {
        parent::__construct('Your account type does not have access to this resource.');
    }

    public function status(): int
    {
        return 403;
    }

    public function errorCode(): string
    {
        return 'ROLE_NOT_PERMITTED';
    }
}
