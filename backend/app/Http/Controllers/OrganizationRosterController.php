<?php

namespace App\Http\Controllers;

use App\Enums\RosterInitiator;
use App\Enums\RosterStatus;
use App\Http\Resources\RosterEntryResource;
use App\Models\AthleteProfile;
use App\Models\Organization;
use App\Models\OrganizationRosterEntry;
use App\Services\Rankings\RankingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

/**
 * Roster management for an organization's administrators. Athletes only join once their guardian confirms.
 */
class OrganizationRosterController extends Controller
{
    /** Days before an organization may invite an athlete whose guardian declined. */
    private const REINVITE_AFTER_DECLINE_DAYS = 30;

    public function __construct(private readonly RankingService $rankingService) {}

    public function index(Organization $organization): AnonymousResourceCollection
    {
        Gate::authorize('manage', $organization);

        $entries = $organization->rosterEntries()
            ->where('status', '!=', RosterStatus::Removed)
            ->with('athleteProfile.sports')
            ->latest('id')
            ->get();

        // Confirmed athletes carry their best national rank, so the roster can be sorted by form.
        $athletes = $entries->where('status', RosterStatus::Confirmed)->pluck('athleteProfile')->filter()->values();
        $bestRanks = $this->rankingService->bestRanksFor($athletes);
        $athletes->each(fn (AthleteProfile $athlete) => $athlete->setAttribute('best_rank', $bestRanks[$athlete->id] ?? null));

        return RosterEntryResource::collection($entries);
    }

    /**
     * Invite a published athlete. The guardian sees the invitation and decides.
     */
    public function store(Request $request, Organization $organization): JsonResponse
    {
        Gate::authorize('manage', $organization);

        $validated = $request->validate([
            'athleteSlug' => ['required', 'string', 'max:120'],
        ]);

        if (! $organization->type->keepsRoster()) {
            throw ValidationException::withMessages(['athleteSlug' => 'Federations do not keep athlete rosters.']);
        }

        $athlete = AthleteProfile::query()->published()->where('slug', $validated['athleteSlug'])->first();

        if (! $athlete) {
            throw ValidationException::withMessages(['athleteSlug' => 'No published athlete portfolio has that link.']);
        }

        $entry = OrganizationRosterEntry::firstOrNew([
            'organization_id' => $organization->id,
            'athlete_profile_id' => $athlete->id,
        ]);

        $this->ensureCanInvite($entry);

        $entry->status = RosterStatus::Pending;
        $entry->initiated_by = RosterInitiator::Organization;
        $entry->responded_at = null;
        $entry->invitedBy()->associate($request->user());
        $entry->save();

        return (new RosterEntryResource($entry->load('athleteProfile.sports')))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Accept a guardian's request for their athlete to join.
     */
    public function accept(Organization $organization, OrganizationRosterEntry $rosterEntry): RosterEntryResource
    {
        return $this->decideGuardianRequest($organization, $rosterEntry, RosterStatus::Confirmed);
    }

    /**
     * Decline a guardian's request for their athlete to join.
     */
    public function decline(Organization $organization, OrganizationRosterEntry $rosterEntry): RosterEntryResource
    {
        return $this->decideGuardianRequest($organization, $rosterEntry, RosterStatus::Declined);
    }

    /**
     * Take an athlete off the roster, or withdraw a pending invitation.
     */
    public function destroy(Organization $organization, OrganizationRosterEntry $rosterEntry): RosterEntryResource
    {
        Gate::authorize('manage', $organization);

        $rosterEntry->respond(RosterStatus::Removed);

        return new RosterEntryResource($rosterEntry->load('athleteProfile.sports'));
    }

    private function decideGuardianRequest(Organization $organization, OrganizationRosterEntry $rosterEntry, RosterStatus $status): RosterEntryResource
    {
        Gate::authorize('manage', $organization);

        if ($rosterEntry->status !== RosterStatus::Pending || ! $rosterEntry->isGuardianRequest()) {
            throw ValidationException::withMessages(['entry' => 'This request is no longer open.']);
        }

        $rosterEntry->respond($status);

        return new RosterEntryResource($rosterEntry->load('athleteProfile.sports'));
    }

    private function ensureCanInvite(OrganizationRosterEntry $entry): void
    {
        if (! $entry->exists) {
            return;
        }

        $message = match ($entry->status) {
            RosterStatus::Pending => 'This athlete already has a pending invitation.',
            RosterStatus::Confirmed => 'This athlete is already on the roster.',
            RosterStatus::Declined => $entry->responded_at?->gt(now()->subDays(self::REINVITE_AFTER_DECLINE_DAYS))
                ? 'The invitation was declined recently. You can invite again after '.self::REINVITE_AFTER_DECLINE_DAYS.' days.'
                : null,
            RosterStatus::Removed => null,
        };

        if ($message) {
            throw ValidationException::withMessages(['athleteSlug' => $message]);
        }
    }
}
