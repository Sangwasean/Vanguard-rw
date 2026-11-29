<?php

namespace App\Http\Controllers;

use App\Enums\RosterInitiator;
use App\Enums\RosterStatus;
use App\Http\Resources\RosterEntryResource;
use App\Models\AthleteProfile;
use App\Models\Organization;
use App\Models\OrganizationRosterEntry;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * A guardian asks for one of their published athletes to join an organization's roster.
 * The organization's administrators accept or decline.
 */
class OrganizationJoinRequestController extends Controller
{
    /** Days before a guardian may ask again after the organization declined. */
    private const REQUEST_AGAIN_AFTER_DECLINE_DAYS = 30;

    public function store(Request $request, Organization $organization): JsonResponse
    {
        $validated = $request->validate([
            'athleteSlug' => ['required', 'string', 'max:120'],
        ]);

        if (! $organization->type->keepsRoster()) {
            throw ValidationException::withMessages(['athleteSlug' => 'Federations do not keep athlete rosters.']);
        }

        $athlete = AthleteProfile::query()
            ->published()
            ->where('slug', $validated['athleteSlug'])
            ->where('owner_id', $request->user()->id)
            ->first();

        if (! $athlete) {
            throw ValidationException::withMessages(['athleteSlug' => 'Choose one of your published athletes.']);
        }

        $entry = OrganizationRosterEntry::firstOrNew([
            'organization_id' => $organization->id,
            'athlete_profile_id' => $athlete->id,
        ]);

        $this->ensureCanRequest($entry);

        $entry->status = RosterStatus::Pending;
        $entry->initiated_by = RosterInitiator::Guardian;
        $entry->responded_at = null;
        $entry->invitedBy()->associate($request->user());
        $entry->save();

        return (new RosterEntryResource($entry->load(['organization', 'athleteProfile.sports'])))
            ->response()
            ->setStatusCode(201);
    }

    private function ensureCanRequest(OrganizationRosterEntry $entry): void
    {
        if (! $entry->exists) {
            return;
        }

        $message = match ($entry->status) {
            RosterStatus::Pending => $entry->isGuardianRequest()
                ? 'You already asked for this athlete to join.'
                : 'This organization already invited your athlete. Check your roster invitations.',
            RosterStatus::Confirmed => 'This athlete is already on the roster.',
            RosterStatus::Declined => $entry->responded_at?->gt(now()->subDays(self::REQUEST_AGAIN_AFTER_DECLINE_DAYS))
                ? 'This request was declined recently. You can ask again after '.self::REQUEST_AGAIN_AFTER_DECLINE_DAYS.' days.'
                : null,
            RosterStatus::Removed => null,
        };

        if ($message) {
            throw ValidationException::withMessages(['athleteSlug' => $message]);
        }
    }
}
