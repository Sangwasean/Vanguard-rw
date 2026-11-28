<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Support inbox
    |--------------------------------------------------------------------------
    |
    | Messages sent through the public contact form are emailed here. Locally,
    | Mailpit captures them at http://localhost:8025.
    |
    */

    'support_email' => env('CONTACT_SUPPORT_EMAIL', env('MAIL_FROM_ADDRESS', 'hello@example.com')),

];
