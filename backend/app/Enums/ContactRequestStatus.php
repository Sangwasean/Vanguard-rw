<?php

namespace App\Enums;

enum ContactRequestStatus: string
{
    case Pending = 'PENDING';
    case Approved = 'APPROVED';
    case Denied = 'DENIED';
}
