<?php

namespace App\Enums;

/**
 * Groups of notifications a user can choose to also receive by email. Everything always appears in the app.
 */
enum NotificationCategory: string
{
    case Requests = 'requests';
    case Events = 'events';
    case Messages = 'messages';
    case Account = 'account';

    /**
     * Email defaults: requests and account decisions matter most; events and messages stay in the app.
     *
     * @return array<string, array{email: bool}>
     */
    public static function defaultPreferences(): array
    {
        return [
            self::Requests->value => ['email' => true],
            self::Events->value => ['email' => false],
            self::Messages->value => ['email' => false],
            self::Account->value => ['email' => true],
        ];
    }
}
