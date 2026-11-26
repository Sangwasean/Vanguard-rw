{{ $appName }} — Reset your password

We received a request to reset the password for your {{ $appName }} account.

Choose a new password:

{!! $resetUrl !!}

This link will expire in {{ $expiresInMinutes }} minutes.

If you didn't request a password reset, you can safely ignore this email.

© {{ date('Y') }} {{ $appName }}. All rights reserved.
