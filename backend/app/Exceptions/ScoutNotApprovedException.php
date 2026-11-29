<?php

namespace App\Exceptions;

use App\Exceptions\utils\ApiException;

class ScoutNotApprovedException extends ApiException
{
    public function __construct()
    {
        parent::__construct('An administrator must approve your scout application before you can view athletes.');
    }

    public function status(): int
    {
        return 403;
    }

    public function errorCode(): string
    {
        return 'SCOUT_NOT_APPROVED';
    }
}
