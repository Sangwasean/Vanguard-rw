<?php

namespace App\Http\Controllers\Organizer;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Requests\SaveOrganizerProfileRequest;
use App\Http\Resources\EventResource;
use App\Http\Resources\OrganizerProfileResource;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\User;

/**
 * Event organisers are appointed by platform administrators, so their profile is public like their events: families
 * can see who runs a camp or tryout before registering a child. Contact details are never shown.
 */
class OrganizerProfileController extends Controller
{
    public function show(User $organizer): OrganizerProfileResource
    {
        abort_unless($organizer->hasRole(Role::EventOrganizer), 404);

        return $this->resource($organizer);
    }

    public function update(SaveOrganizerProfileRequest $request): OrganizerProfileResource
    {
        $request->user()->organizerProfile()->updateOrCreate([], $request->validated());

        return $this->resource($request->user());
    }

    private function resource(User $organizer): OrganizerProfileResource
    {
        $published = Event::query()->where('organizer_id', $organizer->id)->whereNotNull('published_at')->whereNull('cancelled_at');

        $upcoming = Event::query()
            ->where('organizer_id', $organizer->id)
            ->listed()
            ->with('organization')
            ->withCount('registrations')
            ->orderBy('starts_at')
            ->limit(12)
            ->get();

        return (new OrganizerProfileResource($organizer->load('organizerProfile')))->additional([
            'meta' => [
                'eventsHosted' => (clone $published)->where('ends_at', '<', now())->count(),
                'upcomingCount' => (clone $published)->where('visibility', 'PUBLIC')->where('ends_at', '>=', now())->count(),
                'athletesRegistered' => EventRegistration::query()
                    ->whereIn('event_id', (clone $published)->select('id'))
                    ->distinct()
                    ->count('athlete_profile_id'),
            ],
            'upcoming' => EventResource::collection($upcoming),
        ]);
    }
}
