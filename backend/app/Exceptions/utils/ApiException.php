<?php

namespace App\Exceptions\utils;

use RuntimeException;

abstract class ApiException extends RuntimeException
{
    abstract public function status(): int;

    abstract public function errorCode(): string;

    public function extensions(): array
    {
        return [];
    }
}
