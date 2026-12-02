<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use App\Http\Resources\EventPassResource;
use App\Models\AthleteProfile;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Services\Events\EventRegistrationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

class EventRegistrationController extends Controller
{
    public function __construct(
        private readonly EventRegistrationService $registrationService,
    ) {}

    /**
     * Registers a guardian's athlete or an adult athlete registering themselves.
     */
    public function store(Request $request, Event $event): JsonResponse
    {
        Gate::authorize('register', $event);

        $user = $request->user();
        $selfRegistration = $user->hasRole(Role::Athlete);
        $validated = $request->validate([
            'athleteSlug' => [...($selfRegistration ? ['sometimes'] : []), 'required', 'string', 'max:120'],
        ]);

        $profiles = $user->athleteProfiles()->published();
        if (isset($validated['athleteSlug'])) {
            $profiles->where('slug', $validated['athleteSlug']);
        }
        $athlete = $profiles->first();

        if (! $athlete instanceof AthleteProfile) {
            abort(404, $selfRegistration ? 'Publish your athlete profile before registering.' : 'Choose one of your published athletes.');
        }

        $registration = $this->registrationService->register($user, $event, $athlete);

        return (new EventPassResource($registration))
            ->response()
            ->setStatusCode(201)
            ->header('Cache-Control', 'private, no-store');
    }

    /**
     * Every pass for athletes the signed-in guardian manages, soonest event first.
     */
    public function mine(Request $request): JsonResponse
    {
        $passes = EventRegistration::query()
            ->whereHas('athleteProfile', fn ($query) => $query->where('owner_id', $request->user()->id))
            ->with(['event', 'athleteProfile'])
            ->join('events', 'events.id', '=', 'event_registrations.event_id')
            ->orderBy('events.starts_at')
            ->select('event_registrations.*')
            ->get();

        return EventPassResource::collection($passes)
            ->response()
            ->header('Cache-Control', 'private, no-store');
    }

    public function destroy(Request $request, EventRegistration $registration): Response
    {
        if ($registration->athleteProfile->owner_id !== $request->user()->id) {
            abort(404);
        }

        $this->registrationService->cancel($registration);

        return response()->noContent();
    }
}
