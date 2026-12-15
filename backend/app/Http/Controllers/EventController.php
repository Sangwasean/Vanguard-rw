<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use App\Http\Requests\SaveEventRequest;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Models\EventGameBoard;
use App\Models\Organization;
use App\Services\GameBoards\GameBoardRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class EventController extends Controller
{
    /**
     * Public list of upcoming, published events. Events are not sensitive, so no sign-in is needed.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $request->validate(['organization' => ['nullable', 'string', 'max:120']]);

        $events = Event::query()
            ->listed()
            ->when($request->query('organization'), fn ($query, string $slug) => $query->whereHas(
                'organization',
                fn ($organization) => $organization->where('slug', $slug),
            ))
            ->with(['organization', 'opponentOrganization', 'organizer'])
            ->withCount('registrations')
            ->orderBy('starts_at')
            ->limit(200)
            ->get();

        return EventResource::collection($events);
    }

    /**
     * Public event page. Invite-only events open by link; unpublished events are hidden from everyone but their organiser.
     */
    public function show(Request $request, Event $event): EventResource
    {
        $viewer = $request->user('sanctum');
        $event->load(['organization', 'opponentOrganization', 'organizer', 'assignedRegistrars', 'lineupEntries.organization', 'lineupEntries.athlete']);
        $canViewHostRegistrations = (bool) $viewer?->can('viewHostRegistrations', $event);

        if (! $event->isPublished() && ! $canViewHostRegistrations) {
            abort(404);
        }

        return (new EventResource($event->loadCount('registrations')))
            ->additional(['canViewHostRegistrations' => $canViewHostRegistrations]);
    }

    /**
     * Events the signed-in organiser runs, past and future, for their dashboard and check-in.
     */
    public function mine(Request $request): AnonymousResourceCollection
    {
        $validated = $request->validate(['organization' => ['sometimes', 'required', 'string', 'max:120']]);
        $viewer = $request->user();
        $events = Event::query();
        if (isset($validated['organization'])) {
            abort_unless($viewer->hasRole(Role::OrgAdmin), 403);
            $organization = Organization::where('slug', $validated['organization'])->firstOrFail();
            abort_unless($organization->isAdministeredBy($viewer), 403);
            $events->where('organization_id', $organization->id);
        } else {
            $events->where(function ($query) use ($viewer): void {
                $query->where('organizer_id', $viewer->id);
                if ($viewer->hasRole(Role::Registrar)) {
                    $query->orWhereHas('assignedRegistrars', fn ($registrars) => $registrars->whereKey($viewer->id));
                }
            });
        }

        return EventResource::collection($events
            ->with(['organization', 'opponentOrganization', 'organizer', 'assignedRegistrars', 'lineupEntries.organization', 'lineupEntries.athlete'])
            ->withCount('registrations')
            ->orderByDesc('starts_at')
            ->get());
    }

    public function store(SaveEventRequest $request): JsonResponse
    {
        Gate::authorize($request->input('type') === 'MATCH' ? 'createMatch' : 'create', Event::class);

        $event = DB::transaction(function () use ($request): Event {
            $event = new Event($request->eventAttributes());
            $event->organizer()->associate($request->user());
            $event->organization()->associate($request->hostingOrganization());
            $event->opponentOrganization()->associate($request->opponentOrganization());
            $event->published_at = now();
            $event->save();
            $this->syncMatchAssignments($event, $request);

            return $event;
        });

        return (new EventResource($event->load(['organization', 'opponentOrganization', 'organizer', 'assignedRegistrars', 'lineupEntries.organization', 'lineupEntries.athlete'])->loadCount('registrations')))
            ->response()
            ->setStatusCode(201);
    }

    public function update(SaveEventRequest $request, Event $event): EventResource
    {
        Gate::authorize('manage', $event);
        abort_if($event->started_at !== null, 409, 'A started match cannot be edited.');

        $attributes = $request->eventAttributes();
        $registered = $event->registrations()->count();

        if ($attributes['capacity'] < $registered) {
            throw ValidationException::withMessages([
                'capacity' => "{$registered} athletes are already registered. Capacity cannot be lower than that.",
            ]);
        }

        DB::transaction(function () use ($event, $request, $attributes): void {
            $event->fill($attributes);
            $event->organization()->associate($request->hostingOrganization());
            $event->opponentOrganization()->associate($request->opponentOrganization());
            $event->save();
            $this->syncMatchAssignments($event, $request);
        });

        return new EventResource($event->load(['organization', 'opponentOrganization', 'organizer', 'assignedRegistrars', 'lineupEntries.organization', 'lineupEntries.athlete'])->loadCount('registrations'));
    }

    public function start(Event $event): EventResource
    {
        Gate::authorize('manage', $event);
        abort_unless($event->type === 'MATCH', 422, 'Only match events can be started.');
        abort_if($event->isCancelled(), 409, 'A cancelled match cannot be started.');
        abort_if($event->started_at !== null, 409, 'This match has already started.');
        abort_unless(GameBoardRules::supports($event->sport), 422, 'Live scoring is not available for this sport.');

        DB::transaction(function () use ($event): void {
            $event->forceFill(['started_at' => now()])->save();
            EventGameBoard::openFor($event);
        });

        return new EventResource($event->load(['organization', 'opponentOrganization', 'organizer', 'assignedRegistrars', 'lineupEntries.organization', 'lineupEntries.athlete'])->loadCount('registrations'));
    }

    private function syncMatchAssignments(Event $event, SaveEventRequest $request): void
    {
        if ($event->type !== 'MATCH') {
            $event->assignedRegistrars()->detach();
            $event->lineupEntries()->delete();

            return;
        }

        $event->assignedRegistrars()->sync($request->registrarIds());
        $organizationsBySlug = Organization::query()
            ->whereIn('slug', collect($request->lineups())->pluck('organizationSlug')->unique())
            ->pluck('id', 'slug');
        $event->lineupEntries()->delete();
        foreach ($request->lineups() as $lineup) {
            $event->lineupEntries()->create([
                'organization_id' => $organizationsBySlug[$lineup['organizationSlug']],
                'athlete_profile_id' => $lineup['athleteId'],
                'jersey_number' => $lineup['jerseyNumber'],
            ]);
        }
    }

    /**
     * Cancelling keeps the event and its passes so families can see what happened.
     */
    public function cancel(Event $event): EventResource
    {
        Gate::authorize('manage', $event);

        if (! $event->isCancelled()) {
            $event->forceFill(['cancelled_at' => now()])->save();
        }

        return new EventResource($event->load(['organization', 'opponentOrganization', 'organizer', 'assignedRegistrars', 'lineupEntries.organization', 'lineupEntries.athlete'])->loadCount('registrations'));
    }
}
