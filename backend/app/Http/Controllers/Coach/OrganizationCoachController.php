<?php

namespace App\Http\Controllers\Coach;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Resources\Coach\CoachResource;
use App\Models\Organization;
use App\Models\User;
use App\Services\Notifications\Notifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

/**
 * An organisation's admins add coaches to its staff. Coaches choose the Coach role themselves when they sign up, and
 * gain access to the organisation's athletes only once they are added here.
 */
class OrganizationCoachController extends Controller
{
    public function __construct(private readonly Notifier $notifier) {}

    public function index(Organization $organization): AnonymousResourceCollection
    {
        Gate::authorize('manage', $organization);

        return CoachResource::collection($organization->coaches()->orderBy('first_name')->get());
    }

    public function store(Request $request, Organization $organization): JsonResponse
    {
        Gate::authorize('manage', $organization);
        $validated = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'title' => ['nullable', 'string', 'max:60'],
        ]);

        $user = User::query()->whereRaw('lower(email) = ?', [mb_strtolower($validated['email'])])->first();

        $problem = match (true) {
            ! $user => 'No Vanguard account uses that email. Ask them to sign up and choose “Create coach profile”.',
            ! $user->hasVerifiedEmail() => 'That account has not verified its email address yet.',
            $organization->coaches()->whereKey($user->id)->exists() => 'That person is already a coach here.',
            $user->account_type !== null && ! $user->hasRole(Role::Coach) => 'That account is not a coach account. Ask them to sign up with “Create coach profile”.',
            default => null,
        };

        if ($problem) {
            throw ValidationException::withMessages(['email' => $problem]);
        }

        DB::transaction(function () use ($user, $organization, $request, $validated): void {
            $organization->coaches()->attach($user->id, [
                'appointed_by_id' => $request->user()->id,
                'title' => $validated['title'] ?? null,
            ]);
            $user->forceFill(['account_type' => Role::Coach, 'onboarding_goal' => 'coach', 'is_onboarded' => true])->save();
        });

        $this->notifier->coachAppointed($user, $organization);

        return (new CoachResource($organization->coaches()->whereKey($user->id)->first()))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * The person keeps their Coach account, so another club can add them later.
     */
    public function destroy(Organization $organization, User $coach): Response
    {
        Gate::authorize('manage', $organization);
        abort_unless($organization->coaches()->whereKey($coach->id)->exists(), 404);

        $organization->coaches()->detach($coach->id);

        return response()->noContent();
    }
}
