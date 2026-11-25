<?php

namespace App\Exceptions;

use App\Exceptions\utils\ApiException;
use Throwable;

class ResourceNotFoundException extends ApiException
{
    public function __construct(
        string $message = 'This resource was not found.',
        ?Throwable $previous = null,
    ) {
        parent::__construct($message, 0, $previous);
    }


    public function status(): int
    {
        return 404;
    }

    public function errorCode(): string
    {
        return "RESOURCE_NOT_FOUND";
    }
}
