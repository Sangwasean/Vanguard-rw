<?php

namespace App\Exceptions;

use App\Exceptions\utils\ApiException;

/**
 * A registration that breaks an event rule: full, closed, wrong age, already registered and so on.
 */
class EventRegistrationException extends ApiException
{
    public function __construct(
        string $message,
        private readonly string $reason,
        private readonly int $httpStatus = 422,
    ) {
        parent::__construct($message);
    }

    public static function closed(): self
    {
        return new self('This event is no longer taking registrations.', 'EVENT_CLOSED', 409);
    }

    public static function full(): self
    {
        return new self('This event is full.', 'EVENT_FULL', 409);
    }

    public static function alreadyRegistered(): self
    {
        return new self('This athlete is already registered for this event.', 'ALREADY_REGISTERED', 409);
    }

    public static function outsideAgeRange(int $age, int $minAge, int $maxAge): self
    {
        return new self("This event is for ages {$minAge} to {$maxAge}. The athlete will be {$age} on the day.", 'AGE_NOT_ELIGIBLE');
    }

    public static function wrongCategory(): self
    {
        return new self('This event is for a different competition category.', 'CATEGORY_NOT_ELIGIBLE');
    }

    public static function notCancellable(): self
    {
        return new self('A registration cannot be cancelled once the event has started or the athlete has checked in.', 'REGISTRATION_LOCKED', 409);
    }

    public function status(): int
    {
        return $this->httpStatus;
    }

    public function errorCode(): string
    {
        return $this->reason;
    }
}
