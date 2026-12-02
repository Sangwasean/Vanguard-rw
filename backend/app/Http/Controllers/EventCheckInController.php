<?php

namespace App\Http\Controllers;

use App\Http\Requests\CheckInRequest;
use App\Http\Requests\SyncCheckInsRequest;
use App\Http\Resources\EventAttendeeResource;
use App\Http\Resources\EventScoutAthleteResource;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Services\Events\EventRegistrationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Gate;

class EventCheckInController extends Controller
{
    public function __construct(
        private readonly EventRegistrationService $registrationService,
    ) {}

    /**
     * The gate list. The check-in screen caches it so scanning keeps working without signal; it also feeds the CSV export.
     */
    public function attendees(Event $event): JsonResponse
    {
        Gate::authorize('manage', $event);

        $registrations = $event->registrations()
            ->with('athleteProfile')
            ->orderBy('id')
            ->get()
            ->each(fn (EventRegistration $registration) => $registration->setRelation('event', $event));

        return EventAttendeeResource::collection($registrations)
            ->response()
            ->header('Cache-Control', 'private, no-store');
    }

    /** The registration list for the host and approved scouts. */
    public function registeredAthletes(Event $event): JsonResponse
    {
        abort_unless(Gate::any(['viewHostRegistrations', 'viewRegisteredAthletes'], $event), 403);

        $athletes = $event->registrations()
            ->with('athleteProfile.sports')
            ->orderBy('id')
            ->get()
            ->map(fn (EventRegistration $registration) => $registration->athleteProfile);

        return EventScoutAthleteResource::collection($athletes)
            ->response()
            ->header('Cache-Control', 'private, no-store');
    }

    /**
     * Checks a pass in by QR token or backup code. Scanning the same pass again reports the first arrival.
     */
    public function store(CheckInRequest $request, Event $event): JsonResponse
    {
        Gate::authorize('manage', $event);

        $validated = $request->validated();
        $registration = $event->registrations()
            ->when(
                $validated['token'] ?? null,
                fn ($query, string $token) => $query->where('pass_token_hash', EventRegistration::hashToken(trim($token))),
                fn ($query) => $query->where('pass_code', strtoupper(trim($validated['code']))),
            )
            ->with('athleteProfile')
            ->first();

        if (! $registration) {
            return response()->json([
                'status' => 404,
                'title' => 'Not Found',
                'detail' => 'This pass is not registered for this event.',
                'code' => 'PASS_NOT_FOUND',
            ], 404, ['Content-Type' => 'application/problem+json']);
        }

        $registration->setRelation('event', $event);
        $method = $validated['method'] ?? (isset($validated['token']) ? 'scan' : 'manual');
        $firstCheckIn = $this->registrationService->checkIn($registration, $request->user(), $method);

        return response()->json([
            'data' => new EventAttendeeResource($registration),
            'alreadyCheckedIn' => ! $firstCheckIn,
        ]);
    }

    /**
     * Applies check-ins recorded offline. Safe to resend: passes already checked in keep their first time.
     */
    public function sync(SyncCheckInsRequest $request, Event $event): JsonResponse
    {
        Gate::authorize('manage', $event);

        $items = collect($request->validated('checkIns'));
        $registrations = $event->registrations()
            ->whereIn('id', $items->pluck('registrationId'))
            ->get()
            ->keyBy('id');

        $results = $items->map(function (array $item) use ($registrations, $request): array {
            $registration = $registrations->get($item['registrationId']);

            if (! $registration) {
                return ['registrationId' => (string) $item['registrationId'], 'status' => 'not_found'];
            }

            $applied = $this->registrationService->checkIn(
                $registration,
                $request->user(),
                $item['method'],
                Carbon::parse($item['at']),
            );

            return [
                'registrationId' => (string) $registration->id,
                'status' => $applied ? 'checked_in' : 'already_checked_in',
                'checkedInAt' => $registration->checked_in_at->toIso8601String(),
            ];
        });

        return response()->json(['data' => $results->values()]);
    }

    /**
     * Undoes a mistaken check-in at the gate.
     */
    public function destroy(Request $request, Event $event, EventRegistration $registration): JsonResponse
    {
        Gate::authorize('manage', $event);

        if ($registration->event_id !== $event->id) {
            abort(404);
        }

        $registration->forceFill([
            'checked_in_at' => null,
            'checked_in_by' => null,
            'check_in_method' => null,
        ])->save();

        return response()->json(['data' => new EventAttendeeResource($registration->setRelation('event', $event)->load('athleteProfile'))]);
    }
}
