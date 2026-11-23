<?php

namespace App\Exceptions;

use App\Exceptions\utils\ApiException;
use Exception;
use Throwable;

class OtpException extends ApiException
{
    public function __construct(
        string $message = 'Invalid OTP',
        ?Throwable $previous = null,
    ) {
        parent::__construct($message, 0, $previous);
    }

    public function status(): int
    {
        return 422;
    }

    public function errorCode(): string
    {
        return 'INVALID_VERIFICATION_CODE';
    }
}
