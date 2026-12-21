<?php

namespace App\Http\Controllers\Highlights;

use App\Enums\HighlightStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\Highlights\PlayerHighlightResource;
use App\Models\AthleteProfile;
use App\Models\PlayerHighlight;
use App\Services\Notifications\Notifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Video highlights on a portfolio. The family adds clips straight away; the athlete's coaches and registrars suggest
 * clips that only show once the family approves. Everyone who can see the portfolio sees the approved clips.
 */
class PlayerHighlightController extends Controller
{
    public const MAX_PER_ATHLETE = 30;

    public function __construct(private readonly Notifier $notifier) {}

    public function index(Request $request, AthleteProfile $athlete): AnonymousResourceCollection
    {
        Gate::authorize('view', $athlete);
        $user = $request->user();
        $owner = $this->owns($user->id, $athlete);

        $highlights = $athlete->highlights()
            ->when(! $owner, fn ($query) => $query->where(fn ($visible) => $visible
                ->where('status', HighlightStatus::Published)
                ->orWhere('added_by_id', $user->id)))
            ->with(['addedBy', 'event', 'athleteProfile'])
            ->get();

        return PlayerHighlightResource::collection($highlights)->additional(['meta' => [
            'canAdd' => $owner || $user->isCoachFor($athlete) || $user->isRegistrarFor($athlete),
            'canDecide' => $owner,
        ]]);
    }

    public function store(Request $request, AthleteProfile $athlete): JsonResponse
    {
        $user = $request->user();
        $owner = $this->owns($user->id, $athlete);
        abort_unless($owner || $user->isCoachFor($athlete) || $user->isRegistrarFor($athlete), 403, 'Only the family, coaches and registrars add highlights.');
        if (! $owner && $athlete->isAwaitingOwner()) {
            throw ValidationException::withMessages(['url' => 'The family must claim this profile before others add highlights, so they can approve them.']);
        }

        $validated = $request->validate([
            'url' => ['required', 'string', 'max:300'],
            'title' => ['required', 'string', 'min:3', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'sport' => ['required', Rule::in($athlete->sports()->pluck('sport')->all())],
            'event_id' => ['nullable', 'integer', Rule::exists('events', 'id')],
        ], ['sport.in' => 'Choose one of the athlete’s sports.']);
        $video = PlayerHighlight::parseUrl($validated['url']);
        if ($video === null) {
            throw ValidationException::withMessages(['url' => 'Paste a YouTube or Vimeo link that starts with https://.']);
        }
        if ($athlete->highlights()->count() >= self::MAX_PER_ATHLETE) {
            throw ValidationException::withMessages(['url' => 'A portfolio holds up to '.self::MAX_PER_ATHLETE.' highlights. Remove one first.']);
        }

        $highlight = $athlete->highlights()->create([
            ...collect($validated)->except('url')->all(),
            ...$video,
            'added_by_id' => $user->id,
            'status' => $owner ? HighlightStatus::Published : HighlightStatus::AwaitingFamily,
            'decided_at' => $owner ? now() : null,
        ]);
        $highlight->load(['addedBy', 'event', 'athleteProfile.owner']);
        if (! $owner) {
            $this->notifier->highlightAwaitingApproval($highlight);
        }

        return (new PlayerHighlightResource($highlight))->response()->setStatusCode(201);
    }

    public function approve(Request $request, PlayerHighlight $highlight): PlayerHighlightResource
    {
        return $this->decide($request, $highlight, HighlightStatus::Published);
    }

    public function reject(Request $request, PlayerHighlight $highlight): PlayerHighlightResource
    {
        return $this->decide($request, $highlight, HighlightStatus::Rejected);
    }

    public function destroy(Request $request, PlayerHighlight $highlight): Response
    {
        abort_unless($this->owns($request->user()->id, $highlight->athleteProfile) || $highlight->added_by_id === $request->user()->id, 403, 'Only the family or whoever added a highlight can remove it.');
        $highlight->delete();

        return response()->noContent();
    }

    private function decide(Request $request, PlayerHighlight $highlight, HighlightStatus $status): PlayerHighlightResource
    {
        abort_unless($this->owns($request->user()->id, $highlight->athleteProfile), 403, 'Only the athlete’s family approves highlights.');
        abort_unless($highlight->status === HighlightStatus::AwaitingFamily, 422, 'This highlight has already been decided.');
        $highlight->update(['status' => $status, 'decided_at' => now()]);

        return new PlayerHighlightResource($highlight->load(['addedBy', 'event', 'athleteProfile']));
    }

    private function owns(int $userId, AthleteProfile $athlete): bool
    {
        return $athlete->owner_id === $userId && $athlete->owner_confirmed_at !== null;
    }
}
