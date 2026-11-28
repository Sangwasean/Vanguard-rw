<?php

namespace App\Enums;

enum VerificationDocumentType: string
{
    case NationalId = 'NATIONAL_ID';
    case BirthCertificate = 'BIRTH_CERTIFICATE';
    case SchoolId = 'SCHOOL_ID';
    case Passport = 'PASSPORT';
}
