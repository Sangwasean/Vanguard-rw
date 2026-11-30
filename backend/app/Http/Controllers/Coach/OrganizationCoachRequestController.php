<?php

namespace App\Http\Controllers\Coach;

use App\Enums\CoachJoinRequestStatus;
use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Resources\Coach\CoachJoinRequestResource;
use App\Http\Resources\Coach\CoachResource;
use App\Models\CoachJoinRequest;
use App\Models\Organization;
use App\Services\Notifications\Notifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

/**
 * A club's admins answer coaches who asked to join its staff. Accepting adds the coach to the club.
 */
class OrganizationCoachRequestController extends Controller
{
    public function __construct(private readonly Notifier $notifier) {}

    public function index(Organization $organization): AnonymousResourceCollection
    {
        Gate::authorize('manage', $organization);

        $requests = $organization->coachJoinRequests()
            ->where('status', CoachJoinRequestStatus::Pending)
            ->with('coach')
            ->oldest()
            ->get();

        return CoachJoinRequestResource::collection($requests);
    }

    public function accept(Request $request, Organization $organization, CoachJoinRequest $coachJoinRequest): JsonResponse
    {
        Gate::authorize('manage', $organization);
        $validated = $request->validate([
            'title' => ['nullable', 'string', 'max:60'],
        ]);
        $this->ensurePending($coachJoinRequest);
        $coach = $coachJoinRequest->coach;

        if (! $coach->hasRole(Role::Coach)) {
            throw ValidationException::withMessages(['request' => 'This account is no longer a coach account.']);
        }

        DB::transaction(function () use ($organization, $coachJoinRequest, $coach, $request, $validated): void {
            $organization->coaches()->syncWithoutDetaching([$coach->id => [
                'appointed_by_id' => $request->user()->id,
                'title' => $validated['title'] ?? null,
            ]]);
            $this->answer($coachJoinRequest, CoachJoinRequestStatus::Accepted, $request);
        });

        $this->notifier->coachAppointed($coach, $organization);

        return (new CoachResource($organization->coaches()->whereKey($coach->id)->first()))
            ->response()
            ->setStatusCode(201);
    }

    public function decline(Request $request, Organization $organization, CoachJoinRequest $coachJoinRequest): CoachJoinRequestResource
    {
        Gate::authorize('manage', $organization);
        $this->ensurePending($coachJoinRequest);

        $this->answer($coachJoinRequest, CoachJoinRequestStatus::Declined, $request);
        $this->notifier->coachJoinDeclined($coachJoinRequest->load(['organization', 'coach']));

        return new CoachJoinRequestResource($coachJoinRequest);
    }

    private function ensurePending(CoachJoinRequest $coachJoinRequest): void
    {
        if (! $coachJoinRequest->isPending()) {
            throw ValidationException::withMessages(['request' => 'This request has already been answered.']);
        }
    }

    private function answer(CoachJoinRequest $coachJoinRequest, CoachJoinRequestStatus $status, Request $request): void
    {
        $coachJoinRequest->status = $status;
        $coachJoinRequest->responded_at = now();
        $coachJoinRequest->respondedBy()->associate($request->user());
        $coachJoinRequest->save();
    }
}
