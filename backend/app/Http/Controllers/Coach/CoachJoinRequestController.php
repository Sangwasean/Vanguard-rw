<?php

namespace App\Http\Controllers\Coach;

use App\Enums\CoachJoinRequestStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\Coach\CoachJoinRequestResource;
use App\Models\CoachJoinRequest;
use App\Models\Organization;
use App\Services\Notifications\Notifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;

/**
 * A coach asks to join a club's staff, sees their requests and may withdraw one that is still waiting.
 */
class CoachJoinRequestController extends Controller
{
    public function __construct(private readonly Notifier $notifier) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $requests = CoachJoinRequest::query()
            ->whereBelongsTo($request->user(), 'coach')
            ->with('organization')
            ->latest('updated_at')
            ->get();

        return CoachJoinRequestResource::collection($requests);
    }

    public function store(Request $request, Organization $organization): JsonResponse
    {
        $validated = $request->validate([
            'message' => ['nullable', 'string', 'max:300'],
        ]);
        $coach = $request->user();

        $joinRequest = CoachJoinRequest::firstOrNew([
            'organization_id' => $organization->id,
            'user_id' => $coach->id,
        ]);

        $problem = match (true) {
            $organization->coaches()->whereKey($coach->id)->exists() => 'You already coach at this club.',
            $joinRequest->exists && $joinRequest->isPending() => 'You already asked to join this club. Its admins will answer soon.',
            $joinRequest->exists && $joinRequest->wasDeclinedRecently() => 'This club declined your request recently. You can ask again after '.CoachJoinRequest::ASK_AGAIN_AFTER_DECLINE_DAYS.' days.',
            default => null,
        };

        if ($problem) {
            throw ValidationException::withMessages(['message' => $problem]);
        }

        $joinRequest->fill([
            'message' => $validated['message'] ?? null,
            'status' => CoachJoinRequestStatus::Pending,
        ]);
        $joinRequest->responded_at = null;
        $joinRequest->respondedBy()->dissociate();
        $joinRequest->save();

        $this->notifier->coachJoinRequested($joinRequest->load(['organization', 'coach']));

        return (new CoachJoinRequestResource($joinRequest))
            ->response()
            ->setStatusCode(201);
    }

    public function destroy(Request $request, CoachJoinRequest $coachJoinRequest): Response
    {
        abort_unless($coachJoinRequest->user_id === $request->user()->id, 404);

        if (! $coachJoinRequest->isPending()) {
            throw ValidationException::withMessages(['request' => 'Only a request that is still waiting can be withdrawn.']);
        }

        $coachJoinRequest->delete();

        return response()->noContent();
    }
}
