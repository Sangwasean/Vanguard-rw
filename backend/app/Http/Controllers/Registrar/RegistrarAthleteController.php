<?php

namespace App\Http\Controllers\Registrar;

use App\Enums\RosterStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Registrar\RegistrarAthleteRequest;
use App\Http\Resources\OrganizationResource;
use App\Http\Resources\Registrar\RegistrarAthleteResource;
use App\Models\AthleteProfile;
use App\Models\OrganizationRosterEntry;
use App\Services\Athletes\AthleteProfileService;
use App\Services\Notifications\Notifier;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Gate;

/**
 * Registrars may browse published profiles. They may view and maintain records for organisations that appointed them.
 */
class RegistrarAthleteController extends Controller
{
    public function __construct(
        private readonly AthleteProfileService $athleteProfileService,
        private readonly Notifier $notifier,
    ) {}

    public function organizations(Request $request): AnonymousResourceCollection
    {
        return OrganizationResource::collection($request->user()->registrarOrganizations()->orderBy('name')->get());
    }

    public function index(Request $request): AnonymousResourceCollection
    {
        $organizationIds = $request->user()->registrarOrganizations()->pluck('organizations.id');

        $athletes = AthleteProfile::query()
            ->where(function (Builder $query) use ($organizationIds): void {
                $query->whereIn('managed_by_organization_id', $organizationIds)
                    ->orWhereIn('id', OrganizationRosterEntry::query()
                        ->select('athlete_profile_id')
                        ->whereIn('organization_id', $organizationIds)
                        ->where('status', RosterStatus::Confirmed));
            })
            ->with(['sports', 'milestones', 'managingOrganization'])
            ->latest('id')
            ->get();

        return RegistrarAthleteResource::collection($athletes);
    }

    public function show(Request $request, AthleteProfile $athlete): JsonResponse
    {
        $this->authorizeRegistrar($request, $athlete);

        return (new RegistrarAthleteResource($athlete->load(['sports', 'milestones', 'managingOrganization'])))
            ->response()
            ->header('Cache-Control', 'private, no-store');
    }

    public function update(RegistrarAthleteRequest $request, AthleteProfile $athlete): JsonResponse
    {
        $this->authorizeRegistrar($request, $athlete);
        $validated = $request->validated();
        $emailChanged = isset($validated['ownerEmail']) && $athlete->isAwaitingOwner()
            && strcasecmp((string) $athlete->owner_email, $validated['ownerEmail']) !== 0;

        $profile = $this->athleteProfileService->updateByRegistrar(
            $athlete,
            $request->user(),
            Arr::except($validated, ['ownerEmail']),
            $validated['ownerEmail'] ?? null,
        );

        if ($emailChanged) {
            $this->notifier->athleteClaimCreated($profile->load('managingOrganization', 'owner'));
        }

        return (new RegistrarAthleteResource($profile->load('managingOrganization')))
            ->response()
            ->header('Cache-Control', 'private, no-store');
    }

    private function authorizeRegistrar(Request $request, AthleteProfile $athlete): void
    {
        Gate::allowIf(fn () => $request->user()->isRegistrarFor($athlete), 'You do not manage this athlete.');
    }
}
