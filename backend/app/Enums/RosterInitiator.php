<?php

namespace App\Enums;

/**
 * Who started a roster entry: the organization invited the athlete, or the guardian asked to join.
 * The other side always makes the decision.
 */
enum RosterInitiator: string
{
    case Organization = 'ORGANIZATION';
    case Guardian = 'GUARDIAN';
}
