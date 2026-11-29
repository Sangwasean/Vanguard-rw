<?php

namespace App\Http\Controllers\Coach;

use App\Http\Controllers\Controller;
use App\Http\Resources\Coach\AthleteCoachNoteResource;
use App\Models\AthleteCoachNote;
use App\Models\AthleteProfile;
use App\Services\Notifications\Notifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

/**
 * Coaches keep short notes on their athletes. The family reads every note, so nothing about a child is private from
 * their parents.
 */
class AthleteCoachNoteController extends Controller
{
    public function __construct(private readonly Notifier $notifier) {}

    public function index(Request $request, AthleteProfile $athlete): AnonymousResourceCollection
    {
        Gate::authorize('viewCoachNotes', $athlete);

        return AthleteCoachNoteResource::collection($athlete->coachNotes()->with(['author', 'organization'])->limit(100)->get())
            ->additional(['meta' => ['canWrite' => $request->user()->can('addCoachNote', $athlete)]]);
    }

    public function store(Request $request, AthleteProfile $athlete): JsonResponse
    {
        Gate::authorize('addCoachNote', $athlete);
        $validated = $request->validate(['body' => ['required', 'string', 'min:3', 'max:1000']]);

        $note = $athlete->coachNotes()->create([
            'organization_id' => $request->user()->coachingOrganizationIdsFor($athlete)->first(),
            'author_id' => $request->user()->id,
            'body' => trim($validated['body']),
        ]);

        $note->load(['author', 'organization', 'athleteProfile.owner']);
        $this->notifier->coachNoteAdded($note);

        return (new AthleteCoachNoteResource($note))->response()->setStatusCode(201);
    }

    /**
     * Authors remove their own notes.
     */
    public function destroy(Request $request, AthleteCoachNote $note): Response
    {
        abort_unless($note->author_id === $request->user()->id, 403, 'You can only delete your own notes.');

        $note->delete();

        return response()->noContent();
    }
}
