<?php

namespace App\Http\Controllers\Registrar;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Resources\AthleteProfileResource;
use App\Http\Resources\Registrar\AthleteClaimResource;
use App\Models\AthleteProfile;
use App\Models\User;
use App\Services\Athletes\AthleteProfileService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * The family named by a registrar confirms (and takes ownership of) the profile, or declines it.
 * Matching is by verified email, so people who sign up later see the profiles waiting for them.
 */
class AthleteClaimController extends Controller
{
    public function __construct(
        private readonly AthleteProfileService $athleteProfileService,
    ) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        return AthleteClaimResource::collection(
            $this->claimsFor($request->user())->with(['sports', 'milestones', 'managingOrganization', 'createdBy'])->latest('id')->get(),
        );
    }

    public function confirm(Request $request, string $athlete): JsonResponse
    {
        $user = $request->user();
        $profile = $this->claimsFor($user)->where('slug', $athlete)->firstOrFail();
        $validated = $request->validate([
            'publish' => ['required', 'boolean'],
            'guardianRelationship' => ['nullable', Rule::in(['parent', 'legal_guardian'])],
        ]);

        $role = $user->account_type;

        if ($role !== null && ! $user->ownsAthleteProfiles()) {
            abort(403, 'This account type cannot manage athlete profiles.');
        }

        if ($role === Role::Athlete && $profile->isMinor()) {
            throw ValidationException::withMessages(['claim' => 'Athlete accounts are for athletes aged 18 or over. A parent or guardian must confirm this profile.']);
        }

        if ($role === Role::Athlete && $user->athleteProfiles()->whereNotNull('owner_confirmed_at')->exists()) {
            throw ValidationException::withMessages(['claim' => 'An athlete account manages one profile: your own.']);
        }

        $becomesGuardian = $role === Role::Guardian || ($role === null && $profile->isMinor());

        if ($profile->isMinor() && $becomesGuardian && empty($validated['guardianRelationship'])) {
            throw ValidationException::withMessages(['guardianRelationship' => 'Choose your relationship to the athlete.']);
        }

        $confirmed = DB::transaction(function () use ($user, $role, $profile, $validated): AthleteProfile {
            if ($role === null) {
                $user->forceFill([
                    'account_type' => $profile->isMinor() ? Role::Guardian : Role::Athlete,
                    'onboarding_goal' => $profile->isMinor() ? 'manage_athlete' : 'my_profile',
                    'is_onboarded' => true,
                ])->save();
            }

            return $this->athleteProfileService->confirmOwnership(
                $profile,
                $user,
                $validated['publish'],
                $validated['guardianRelationship'] ?? null,
            );
        });

        return (new AthleteProfileResource($confirmed))
            ->response()
            ->header('Cache-Control', 'private, no-store');
    }

    /**
     * Declining deletes the record the registrar entered: nothing about the athlete stays on Vanguard.
     */
    public function decline(Request $request, string $athlete): Response
    {
        $this->claimsFor($request->user())->where('slug', $athlete)->firstOrFail()->delete();

        return response()->noContent();
    }

    /**
     * @return Builder<AthleteProfile>
     */
    private function claimsFor(User $user): Builder
    {
        return AthleteProfile::query()
            ->whereNull('owner_confirmed_at')
            ->when(
                $user->hasVerifiedEmail(),
                fn (Builder $query) => $query->where(fn (Builder $query) => $query
                    ->where('owner_id', $user->id)
                    ->orWhereRaw('lower(owner_email) = ?', [mb_strtolower($user->email)])),
                fn (Builder $query) => $query->whereRaw('1 = 0'),
            );
    }
}
