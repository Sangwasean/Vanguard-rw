<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light dark">
    <meta name="supported-color-schemes" content="light dark">
    <title>{{ $appName }} password reset</title>
    <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@800&family=Figtree:wght@400;600&display=swap" rel="stylesheet">
    <style>
        :root { color-scheme: light dark; }
        body { margin: 0; padding: 0; background: #F5F8F6; }
        a { color: #FFFFFF; text-decoration: none; }
        @media (prefers-color-scheme: dark) {
            .page { background: #0B1610 !important; }
            .card { background: #12241B !important; border-color: #24402F !important; }
            .ink { color: #F5F8F6 !important; }
            .mute { color: #A9BDB1 !important; }
            .notice { background: #1B3427 !important; }
            .brand { color: #FFFFFF !important; }
        }
        @media (max-width: 620px) {
            .card { padding: 28px 22px !important; }
            .button-wrap { width: 100% !important; }
            .button { display: block !important; text-align: center !important; }
        }
    </style>
</head>
<body>
{{-- Inbox preview text --}}
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#F5F8F6;">
    Reset your {{ $appName }} password using the secure link in this email.
</div>

<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="page" style="background:#F5F8F6;">
    <tr>
        <td align="center" style="padding:40px 12px;">
            <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:560px;max-width:100%;border-collapse:separate;">
                <tr>
                    <td class="card" style="background:#FFFFFF;border:1px solid #D9E3DD;border-top:4px solid #1D6B45;border-radius:14px;padding:36px 40px;font-family:Figtree,Arial,sans-serif;color:#12241B;">
                        <div class="brand" style="font-family:'Bricolage Grotesque','Trebuchet MS',Arial,sans-serif;font-size:22px;font-weight:800;letter-spacing:-.3px;color:#124A2F;">
                            {{ $appName }}<span style="color:#F5B700;">.</span>
                        </div>

                        <p class="ink" style="margin:28px 0 0;font-size:22px;line-height:1.35;font-weight:600;color:#12241B;">
                            Reset your password
                        </p>
                        <p class="ink" style="margin:12px 0 0;font-size:16px;line-height:1.7;color:#12241B;">
                            We received a request to reset the password for your {{ $appName }} account. Click the button below to choose a new password.
                        </p>

                        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 22px;border-collapse:separate;">
                            <tr>
                                <td class="button-wrap" bgcolor="#1D6B45" style="border-radius:9px;">
                                    <a class="button" href="{{ $resetUrl }}" style="display:inline-block;padding:15px 25px;background:#1D6B45;border:1px solid #1D6B45;border-radius:9px;font-family:Figtree,Arial,sans-serif;font-size:15px;font-weight:600;line-height:1.2;color:#FFFFFF;text-decoration:none;">
                                        Reset password
                                    </a>
                                </td>
                            </tr>
                        </table>

                        <p class="ink" style="margin:0 0 10px;font-size:15px;line-height:1.6;color:#12241B;">
                            This link will expire in <strong>{{ $expiresInMinutes }} minutes</strong>.
                        </p>
                        <p class="mute" style="margin:0;font-size:14px;line-height:1.7;color:#5B6E64;">
                            If you didn't request a password reset, you can safely ignore this email.
                        </p>


                    </td>
                </tr>
                <tr>
                    <td class="mute" style="padding:18px 8px 0;font-family:Figtree,Arial,sans-serif;font-size:12px;color:#8A9A91;text-align:center;">
                        &copy; {{ date('Y') }} {{ $appName }}. All rights reserved.
                    </td>
                </tr>
            </table>
        </td>
    </tr>
</table>
</body>
</html>
