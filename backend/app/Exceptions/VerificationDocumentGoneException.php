<?php

namespace App\Exceptions;

use App\Exceptions\utils\ApiException;

class VerificationDocumentGoneException extends ApiException
{
    public function __construct()
    {
        parent::__construct('This document was deleted after review.');
    }

    public function status(): int
    {
        return 410;
    }

    public function errorCode(): string
    {
        return 'VERIFICATION_DOCUMENT_GONE';
    }
}
