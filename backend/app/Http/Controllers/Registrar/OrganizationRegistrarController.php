<?php

namespace App\Http\Controllers\Registrar;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Resources\Registrar\RegistrarResource;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

/**
 * An organisation's admins appoint and remove the registrars who enter athletes for it.
 */
class OrganizationRegistrarController extends Controller
{
    /**
     * Roles granted by an administrator that a registrar appointment must never replace.
     *
     * @var list<Role>
     */
    private const PROTECTED_ROLES = [Role::OrgAdmin, Role::EventOrganizer, Role::SuperAdmin];

    public function index(Organization $organization): AnonymousResourceCollection
    {
        Gate::authorize('manage', $organization);

        return RegistrarResource::collection($organization->registrars()->orderBy('first_name')->get());
    }

    public function store(Request $request, Organization $organization): JsonResponse
    {
        Gate::authorize('manage', $organization);
        $validated = $request->validate(['email' => ['required', 'email', 'max:255']]);

        $user = User::query()->whereRaw('lower(email) = ?', [mb_strtolower($validated['email'])])->first();

        $problem = match (true) {
            ! $user => 'No Vanguard account uses that email. Ask them to sign up first.',
            ! $user->hasVerifiedEmail() => 'That account has not verified its email address yet.',
            $user->hasRole(...self::PROTECTED_ROLES) => 'That account already has an admin or organiser role.',
            $organization->registrars()->whereKey($user->id)->exists() => 'That person is already a registrar here.',
            $user->hasRole(Role::Registrar) => 'That person is already a registrar for another organisation.',
            $user->athleteProfiles()->exists() => 'That account manages athlete profiles, so it cannot also be a registrar.',
            default => null,
        };

        if ($problem) {
            throw ValidationException::withMessages(['email' => $problem]);
        }

        DB::transaction(function () use ($user, $organization, $request): void {
            $organization->registrars()->attach($user->id, ['appointed_by_id' => $request->user()->id]);
            $user->forceFill(['account_type' => Role::Registrar, 'is_onboarded' => true])->save();
        });

        return (new RegistrarResource($organization->registrars()->whereKey($user->id)->first()))
            ->response()
            ->setStatusCode(201);
    }

    public function destroy(Organization $organization, User $registrar): Response
    {
        Gate::authorize('manage', $organization);
        abort_unless($organization->registrars()->whereKey($registrar->id)->exists(), 404);

        DB::transaction(function () use ($organization, $registrar): void {
            $organization->registrars()->detach($registrar->id);

            if (! $registrar->registrarOrganizations()->exists() && $registrar->hasRole(Role::Registrar)) {
                $registrar->forceFill(['account_type' => null, 'is_onboarded' => false])->save();
            }
        });

        return response()->noContent();
    }
}
