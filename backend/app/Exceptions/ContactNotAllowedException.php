<?php

namespace App\Exceptions;

use App\Exceptions\utils\ApiException;

/**
 * A contact request or message that breaks a guardian-consent rule.
 */
class ContactNotAllowedException extends ApiException
{
    public function __construct(
        string $message,
        private readonly string $errorCodeValue = 'CONTACT_NOT_ALLOWED',
        private readonly int $statusCode = 409,
    ) {
        parent::__construct($message);
    }

    public static function requestPending(): self
    {
        return new self('You already have a request waiting for this guardian’s answer.', 'CONTACT_REQUEST_PENDING');
    }

    public static function alreadyConnected(): self
    {
        return new self('The guardian already approved your request. Continue in your messages.', 'CONTACT_ALREADY_APPROVED');
    }

    public static function recentlyDenied(): self
    {
        return new self('The guardian declined a recent request. You can ask again later.', 'CONTACT_RECENTLY_DENIED');
    }

    public static function ownAthlete(): self
    {
        return new self('You manage this athlete already.', 'CONTACT_OWN_ATHLETE', 422);
    }

    public static function alreadyDecided(): self
    {
        return new self('This request has already been answered.', 'CONTACT_REQUEST_DECIDED');
    }

    public static function conversationClosed(): self
    {
        return new self('This conversation is closed.', 'CONVERSATION_CLOSED');
    }

    public static function trialAlreadyAnswered(): self
    {
        return new self('This trial invite has already been answered.', 'TRIAL_ALREADY_ANSWERED');
    }

    public function status(): int
    {
        return $this->statusCode;
    }

    public function errorCode(): string
    {
        return $this->errorCodeValue;
    }
}
