<?php

namespace App\Http\Controllers;

use App\Http\Requests\SaveEventRequest;
use App\Http\Resources\EventResource;
use App\Models\Event;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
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
            ->with(['organization', 'organizer'])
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

        if (! $event->isPublished() && ! $viewer?->can('manage', $event)) {
            abort(404);
        }

        return new EventResource($event->load(['organization', 'organizer'])->loadCount('registrations'));
    }

    /**
     * Events the signed-in organiser runs, past and future, for their dashboard and check-in.
     */
    public function mine(Request $request): AnonymousResourceCollection
    {
        $events = Event::query()
            ->where('organizer_id', $request->user()->id)
            ->with(['organization', 'organizer'])
            ->withCount('registrations')
            ->orderByDesc('starts_at')
            ->get();

        return EventResource::collection($events);
    }

    public function store(SaveEventRequest $request): JsonResponse
    {
        Gate::authorize('create', Event::class);

        $event = new Event($request->eventAttributes());
        $event->organizer()->associate($request->user());
        $event->organization()->associate($request->hostingOrganization());
        $event->published_at = now();
        $event->save();

        return (new EventResource($event->load(['organization', 'organizer'])->loadCount('registrations')))
            ->response()
            ->setStatusCode(201);
    }

    public function update(SaveEventRequest $request, Event $event): EventResource
    {
        Gate::authorize('manage', $event);

        $attributes = $request->eventAttributes();
        $registered = $event->registrations()->count();

        if ($attributes['capacity'] < $registered) {
            throw ValidationException::withMessages([
                'capacity' => "{$registered} athletes are already registered. Capacity cannot be lower than that.",
            ]);
        }

        $event->fill($attributes);
        $event->organization()->associate($request->hostingOrganization());
        $event->save();

        return new EventResource($event->load(['organization', 'organizer'])->loadCount('registrations'));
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

        return new EventResource($event->load(['organization', 'organizer'])->loadCount('registrations'));
    }
}
