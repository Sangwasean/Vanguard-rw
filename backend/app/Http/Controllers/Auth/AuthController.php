<?php

namespace App\Http\Controllers\Auth;

use App\Enums\Role;
use App\Exceptions\EmailNotVerifiedException;
use App\Exceptions\InvalidCredentialsException;
use App\Exceptions\PasswordResetException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ChangePasswordRequest;
use App\Http\Requests\Auth\CompleteAthleteOnboardingRequest;
use App\Http\Requests\Auth\ForgotPasswordRequest;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterNewUserRequest;
use App\Http\Requests\Auth\ResendEmailVerificationRequest;
use App\Http\Requests\Auth\ResetPasswordRequest;
use App\Http\Requests\Auth\VerifyEmailTokenRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Notifications\Auth\VerifyEmailNotification;
use App\Services\Athletes\AthleteProfileService;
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

        $verificationToken = $this->authService->generateEmailVerificationToken($user);
        $user->notify(new VerifyEmailNotification($verificationToken));

        return response()->json([
            'message' => 'Verify your email address',
        ], 201);
    }

    public function me(Request $request): UserResource
    {
        return new UserResource($request->user());
    }

    public function completeOnboarding(Request $request): UserResource
    {
        $validated = $request->validate([
            'goal' => ['required', 'in:discover,coach,create_club_academy,create_organization,registrar'],
        ]);

        $user = $request->user();
        $user->onboarding_goal = $validated['goal'];
        $user->assignSelfSelectedRole(Role::fromOnboardingGoal($validated['goal']));
        $user->is_onboarded = true;
        $user->onboarding_step = null;
        $user->save();

        return new UserResource($user);
    }

    public function completeAthleteOnboarding(CompleteAthleteOnboardingRequest $request, AthleteProfileService $profiles): UserResource
    {
        $validated = $request->validated();
        $user = $request->user();
        $goal = $validated['goal'];
        unset($validated['goal']);

        return DB::transaction(function () use ($user, $goal, $validated, $profiles): UserResource {
            $user->onboarding_goal = $goal;
            $user->assignSelfSelectedRole(Role::fromOnboardingGoal($goal));
            $user->save();

            abort_unless($user->ownsAthleteProfiles(), 403);

            $profiles->publish($user, $validated);

            $user->is_onboarded = true;
            $user->onboarding_step = null;
            $user->save();

            return new UserResource($user);
        });
    }

    public function verifyEmail(VerifyEmailTokenRequest $request): JsonResponse
    {
        $this->authService->verifyEmailToken($request->validated('token'));

        return response()->json([
            'message' => 'Email verification was successful. You can now sign in.',
        ]);
    }

    public function resendVerificationLink(ResendEmailVerificationRequest $request): JsonResponse
    {
        $user = User::whereEmail($request->validated('email'))->first();

        if ($user && ! $user->hasVerifiedEmail()) {
            $verificationToken = $this->authService->generateEmailVerificationToken($user);
            $user->notify(new VerifyEmailNotification($verificationToken));
        }

        return response()->json([
            'message' => 'If an unverified account exists for this email address, a new verification link will arrive shortly.',
        ], 202);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $user = User::whereEmail($validated['email'])->first();

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            throw new InvalidCredentialsException;
        }

        if (! $user->hasVerifiedEmail()) {
            throw new EmailNotVerifiedException;
        }

        $accessToken = $user->createToken('access_token', ['*'], now()->addMinutes(config('sanctum.idle_expiration')))->plainTextToken;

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
            'email' => $validated['email'],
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
            throw new PasswordResetException;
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
