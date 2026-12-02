<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use App\Http\Resources\EventPassResource;
use App\Models\AthleteProfile;
use App\Models\Event;
use App\Models\EventInvitation;
use App\Services\Events\EventRegistrationService;
use App\Services\Notifications\Notifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class EventInvitationController extends Controller
{
    public function index(Request $request, Event $event): JsonResponse
    {
        $invitations = EventInvitation::query()
            ->where('event_id', $event->id)
            ->whereHas('athleteProfile', fn ($query) => $query->where('owner_id', $request->user()->id))
            ->with('athleteProfile')
            ->orderBy('id')
            ->get();

        return response()->json(['data' => $invitations->map($this->details(...))])
            ->header('Cache-Control', 'private, no-store');
    }

    public function store(Request $request, Event $event, Notifier $notifier): JsonResponse
    {
        $sender = $request->user();
        abort_unless($sender->hasRole(Role::OrgAdmin) && $sender->canViewTalent() && $event->isOrganizedBy($sender), 403);
        abort_unless($event->acceptsRegistrations(), 409, 'This event is no longer taking registrations.');

        $validated = $request->validate(['athleteSlug' => ['required', 'string', 'max:120']]);
        $athlete = AthleteProfile::query()->published()->where('slug', $validated['athleteSlug'])->with('owner')->firstOrFail();
        abort_unless($athlete->owner, 422, 'This athlete needs an account owner who can answer the invitation.');

        $invitation = EventInvitation::query()->firstOrCreate(
            ['event_id' => $event->id, 'athlete_profile_id' => $athlete->id],
            ['status' => $event->registrations()->where('athlete_profile_id', $athlete->id)->exists() ? EventInvitation::ACCEPTED : EventInvitation::PENDING],
        );
        if ($invitation->wasRecentlyCreated && $invitation->status === EventInvitation::PENDING) {
            $notifier->eventInvited($event, $athlete);
        }

        return response()->json(['data' => ['status' => $invitation->status]], $invitation->wasRecentlyCreated ? 201 : 200);
    }

    public function respond(Request $request, Event $event, EventInvitation $invitation, EventRegistrationService $registrations, Notifier $notifier): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validate(['decision' => ['required', 'in:accept,decline']]);
        $accept = $validated['decision'] === 'accept';

        return DB::transaction(function () use ($request, $event, $invitation, $registrations, $notifier, $user, $accept): JsonResponse {
            $event = Event::query()->lockForUpdate()->findOrFail($event->id);
            $invitation = EventInvitation::query()->where('event_id', $event->id)->lockForUpdate()->findOrFail($invitation->id);
            $athlete = $invitation->athleteProfile;
            abort_unless($athlete->owner_id === $user->id, 404);

            $status = $accept ? EventInvitation::ACCEPTED : EventInvitation::DECLINED;
            abort_unless(in_array($invitation->status, [EventInvitation::PENDING, $status], true), 409, 'This invitation has already been answered.');

            $pass = null;
            if ($accept) {
                Gate::authorize('register', $event);
                $pass = $event->registrations()->where('athlete_profile_id', $athlete->id)->first();
                if ($invitation->status === EventInvitation::PENDING && ! $pass) {
                    abort_unless($athlete->isPublished(), 422, 'Publish this athlete’s profile before accepting the invitation.');
                    $pass = $registrations->register($user, $event, $athlete);
                }
            }

            if ($invitation->status === EventInvitation::PENDING) {
                $invitation->forceFill(['status' => $status])->save();
                DB::afterCommit(fn () => $notifier->eventInvitationAnswered($event, $athlete, $accept));
            }

            return response()->json([
                'data' => $this->details($invitation),
                'pass' => $pass ? (new EventPassResource($pass->setRelation('event', $event)->setRelation('athleteProfile', $athlete)))->resolve($request) : null,
            ])->header('Cache-Control', 'private, no-store');
        });
    }

    /** @return array{id: string, status: string, athleteName: string} */
    private function details(EventInvitation $invitation): array
    {
        $athlete = $invitation->athleteProfile;

        return [
            'id' => (string) $invitation->id,
            'status' => $invitation->status,
            'athleteName' => trim("{$athlete->first_name} {$athlete->last_name}"),
        ];
    }
}
