<?php

namespace App\Http\Controllers;

use App\Enums\RosterStatus;
use App\Http\Resources\RosterEntryResource;
use App\Models\OrganizationRosterEntry;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

/**
 * The guardian's side of rosters: see invitations for their athletes, accept or decline, and leave.
 */
class RosterInviteController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $entries = OrganizationRosterEntry::query()
            ->whereHas('athleteProfile', fn (Builder $query) => $query->where('owner_id', $request->user()->id))
            ->whereIn('status', [RosterStatus::Pending, RosterStatus::Confirmed])
            ->with(['organization', 'athleteProfile.sports'])
            ->orderByRaw("case when status = 'PENDING' then 0 else 1 end")
            ->latest('id')
            ->get();

        return RosterEntryResource::collection($entries);
    }

    /**
     * Accept an organization's invitation. A guardian cannot accept their own join request.
     */
    public function confirm(OrganizationRosterEntry $entry): RosterEntryResource
    {
        if ($entry->isGuardianRequest()) {
            Gate::authorize('respond', $entry);

            throw ValidationException::withMessages(['entry' => 'The organization decides on your request.']);
        }

        return $this->decide($entry, RosterStatus::Confirmed);
    }

    /**
     * Decline an organization's invitation, or withdraw your own pending join request.
     */
    public function decline(OrganizationRosterEntry $entry): RosterEntryResource
    {
        return $this->decide($entry, $entry->isGuardianRequest() ? RosterStatus::Removed : RosterStatus::Declined);
    }

    /**
     * Leave a roster at any time.
     */
    public function leave(OrganizationRosterEntry $entry): RosterEntryResource
    {
        Gate::authorize('respond', $entry);

        if ($entry->status !== RosterStatus::Confirmed) {
            throw ValidationException::withMessages(['entry' => 'This athlete is not on the roster.']);
        }

        $entry->respond(RosterStatus::Removed);

        return new RosterEntryResource($entry->load(['organization', 'athleteProfile.sports']));
    }

    private function decide(OrganizationRosterEntry $entry, RosterStatus $status): RosterEntryResource
    {
        Gate::authorize('respond', $entry);

        if ($entry->status !== RosterStatus::Pending) {
            throw ValidationException::withMessages(['entry' => 'This invitation is no longer open.']);
        }

        $entry->respond($status);

        return new RosterEntryResource($entry->load(['organization', 'athleteProfile.sports']));
    }
}
