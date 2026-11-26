<?php

namespace App\Http\Controllers\Auth;

use App\Exceptions\EmailNotVerifiedException;
use App\Exceptions\InvalidCredentialsException;
use App\Exceptions\PasswordResetException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ChangePasswordRequest;
use App\Http\Requests\Auth\ForgotPasswordRequest;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterNewUserRequest;
use App\Http\Requests\Auth\ResendOtpRequest;
use App\Http\Requests\Auth\ResetPasswordRequest;
use App\Http\Requests\Auth\VerifyEmailRequest;
use App\Models\User;
use App\Notifications\Auth\VerifyEmailNotification;
use App\Services\Auth\AuthService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Laravel\Sanctum\PersonalAccessToken;

class AuthController extends Controller
{

    public function __construct(
        private readonly AuthService $authService,
    ) {}

    public function register(RegisterNewUserRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $user = User::create($validated);

        $otp = $this->authService->generateAndSaveOtp($user);
        $user->notify(new VerifyEmailNotification($otp));

        //TODO: Save the onboarding step to who-are-you

        return response()->json([
            'message' => 'Verify your email address'
        ], 201);
    }

    public function verifyEmail(VerifyEmailRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $accessToken = $this->authService->verifyEmailAndReturnAccessToken($validated['email'], $validated['otp']);

        return response()->json([
            'message' => 'Email verification was successful',
            'data' => [
                'access_token' => $accessToken,
            ],
        ]);
    }

    public function resendOtp(ResendOtpRequest $request): JsonResponse
    {
        $user = User::whereEmail($request->validated('email'))->first();

        if ($user && ! $user->hasVerifiedEmail()) {
            $otp = $this->authService->generateAndSaveOtp($user);
            $user->notify(new VerifyEmailNotification($otp));
        }

        return response()->json([
            'message' => 'If the email address is registered, a new OTP will arrive shortly'
        ], 202);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $user = User::whereEmail($validated['email'])->first();

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            throw new InvalidCredentialsException();
        }

        if (! $user->hasVerifiedEmail()) {
            throw new EmailNotVerifiedException();
        }

        $accessToken = $user->createToken('access_token')->plainTextToken;

        return response()->json([
           'message' => 'Login was successful',
           'data' => [
               'access_token' => $accessToken,
           ],
        ]);
    }

    public function forgotPassword(ForgotPasswordRequest $request): JsonResponse
    {
        $validated = $request->validated();

        Password::sendResetLink([
            'email' => $validated['email']
        ]);

        return response()->json([
            'message' => 'If an account exists for this email address, a password reset link will arrive shortly.',
        ], 202);
    }

    public function resetPassword(ResetPasswordRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $status = Password::broker()->reset($validated, function (User $user, string $password): void {
            DB::transaction(function () use ($user, $password): void {
                $user->update(['password' => $password]);
                $user->tokens()->delete();
            });
        });

        if ($status !== Password::PASSWORD_RESET) {
            throw new PasswordResetException();
        }

        return response()->json([
            'message' => 'Password reset was successful, proceed to login.',
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();
        $token = $user->currentAccessToken();

        if (! $token instanceof PersonalAccessToken) {
            return response()->json(['message' => 'No bearer token to revoke'], 400);
        }

        $token->delete();

        return response()->json(['message' => 'Logged out']);
    }

    public function logoutAll(Request $request): JsonResponse
    {
        $request->user()->tokens()->delete();

        return response()->json([
            'message' => 'You have been logged out across all devices',
        ]);
    }

    public function changePassword(ChangePasswordRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $user = $request->user();

        DB::transaction(function () use ($user, $validated) {
            $user->update(['password' => $validated['new_password']]);
            $user->tokens()->delete();
        });

        return response()->json([
            'message' => 'Your password has been changed. Proceed to log in again.',
        ]);
    }
}
