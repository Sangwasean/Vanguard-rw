<?php

namespace App\Http\Controllers\Coach;

use App\Enums\DevelopmentGoalStatus;
use App\Enums\DevelopmentPlanStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\SaveAthleteDraftRequest;
use App\Models\AthleteProfile;
use App\Models\CompetitionSeason;
use App\Models\DevelopmentGoal;
use App\Models\DevelopmentPlan;
use App\Models\Event;
use App\Models\EventInvitation;
use App\Models\Message;
use App\Models\Spotlight;
use App\Services\Athletes\AthleteDevelopment;
use App\Services\Notifications\Notifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/**
 * The athlete development dashboard, and the plans and goals coaches set on it. The family, coaches and registrars
 * read it; only the athlete's coaches change plans.
 */
class DevelopmentController extends Controller
{
    public function __construct(private readonly AthleteDevelopment $development, private readonly Notifier $notifier) {}

    public function show(Request $request, AthleteProfile $athlete): JsonResponse
    {
        Gate::authorize('viewCoachNotes', $athlete);
        $sports = $athlete->sports()->pluck('sport')->all();
        $sport = $request->validate(['sport' => ['nullable', Rule::in($sports)]])['sport'] ?? ($sports[0] ?? 'SOCCER');
        $owner = $request->user()->id === $athlete->owner_id && $athlete->owner_confirmed_at !== null;

        return response()->json([
            'data' => [...$this->development->dashboard($athlete, $sport), 'sports' => $sports,
                'opportunities' => $owner ? $this->opportunities($athlete, $sport) : null,
                'achievements' => $this->achievements($athlete, $sport),
                'rankingHistory' => DB::table('monthly_athlete_rankings')->where('athlete_profile_id', $athlete->id)
                    ->where('sport', $sport)->latest('month')->limit(12)->get()->reverse()->values()],
            'meta' => ['canManage' => $request->user()->isCoachFor($athlete)],
        ])->header('Cache-Control', 'private, no-store');
    }

    private function achievements(AthleteProfile $athlete, string $sport): array
    {
        $awards = CompetitionSeason::query()->whereNotNull('awards')
            ->whereHas('competition', fn ($query) => $query->where('sport', $sport))
            ->with('competition')->latest('starts_on')->get()
            ->flatMap(fn (CompetitionSeason $season) => collect($season->awards)
                ->where('athleteId', $athlete->id)
                ->map(fn (array $award): array => [
                    'title' => $award['label'],
                    'context' => $season->competition->name.' · '.$season->name,
                    'href' => '/competitions/'.$season->competition->slug,
                ]));

        return $awards->concat(Spotlight::query()->published()->whereBelongsTo($athlete, 'athleteProfile')
            ->where('sport', $sport)->latest('published_at')->limit(30)->get()
            ->map(fn (Spotlight $spotlight): array => [
                'title' => $spotlight->headline,
                'context' => $spotlight->category->label(),
                'href' => '/spotlight',
            ]))->values()->all();
    }

    private function opportunities(AthleteProfile $athlete, string $sport): array
    {
        $events = Event::query()->where('sport', $sport)->whereNotNull('published_at')->whereNull('cancelled_at')
            ->where('starts_at', '>=', now())->whereIn('id', EventInvitation::query()->select('event_id')
            ->where('athlete_profile_id', $athlete->id)->where('status', EventInvitation::PENDING))
            ->orderBy('starts_at')->limit(12)->get();
        $trials = Message::query()->whereNotNull('trial_event_title')->where('trial_starts_at', '>=', now())
            ->where(fn ($messages) => $messages->whereNull('trial_response')->orWhere('trial_response', Message::TRIAL_ACCEPTED))
            ->where('sender_id', '!=', $athlete->owner_id)
            ->whereHas('conversation', fn ($conversations) => $conversations
                ->where('athlete_profile_id', $athlete->id)->where('guardian_id', $athlete->owner_id)->whereNull('closed_at'))
            ->orderBy('trial_starts_at')->limit(12)->get();

        return [
            'events' => $events->map(fn (Event $event): array => [
                'id' => (string) $event->id, 'title' => $event->title, 'startsAt' => $event->starts_at->toIso8601String(), 'venue' => $event->venue_name,
            ]),
            'trials' => $trials->map(fn (Message $message): array => [
                'id' => (string) $message->id, 'title' => $message->trial_event_title,
                'startsAt' => $message->trial_starts_at->toIso8601String(), 'venue' => $message->trial_venue, 'status' => $message->trial_response,
            ]),
        ];
    }

    public function storePlan(Request $request, AthleteProfile $athlete): JsonResponse
    {
        abort_unless($request->user()->isCoachFor($athlete), 403, 'Only the athlete’s coaches set development plans.');
        $validated = $request->validate([
            'sport' => ['required', Rule::in(array_keys(SaveAthleteDraftRequest::POSITIONS))],
            'title' => ['required', 'string', 'min:3', 'max:120'],
            'focus' => ['nullable', 'string', 'max:2000'],
            'starts_on' => ['required', 'date'],
            'ends_on' => ['nullable', 'date', 'after:starts_on'],
        ]);

        $plan = $athlete->developmentPlans()->create([
            ...$validated,
            'organization_id' => $request->user()->coachingOrganizationIdsFor($athlete)->first(),
            'author_id' => $request->user()->id,
        ]);
        $plan->load(['goals', 'author', 'organization', 'athleteProfile.owner']);
        $this->notifier->developmentPlanCreated($plan);

        return response()->json(['data' => $this->development->plan($plan, $athlete)], 201);
    }

    public function updatePlan(Request $request, DevelopmentPlan $plan): JsonResponse
    {
        $this->authorizeCoach($request, $plan);
        $plan->update($request->validate([
            'title' => ['sometimes', 'string', 'min:3', 'max:120'],
            'focus' => ['nullable', 'string', 'max:2000'],
            'ends_on' => ['nullable', 'date', 'after:'.$plan->starts_on->toDateString()],
            'status' => ['sometimes', Rule::enum(DevelopmentPlanStatus::class)],
        ]));

        return response()->json(['data' => $this->development->plan($plan->load(['goals', 'author', 'organization']), $plan->athleteProfile)]);
    }

    public function storeGoal(Request $request, DevelopmentPlan $plan): JsonResponse
    {
        $this->authorizeCoach($request, $plan);
        $validated = $request->validate([
            'title' => ['required', 'string', 'min:3', 'max:160'],
            'stat_key' => ['nullable', Rule::in(array_keys(AthleteDevelopment::goalStats($plan->sport)))],
            'target_value' => ['required_with:stat_key', 'nullable', 'numeric', 'min:0', 'max:1000'],
            'due_on' => ['nullable', 'date'],
        ], ['stat_key.in' => 'Choose a statistic recorded on this sport’s game board.']);

        $plan->goals()->create([
            ...$validated,
            'baseline_value' => isset($validated['stat_key'])
                ? AthleteDevelopment::baseline($plan->athleteProfile, $plan->sport, $validated['stat_key'], $plan->starts_on)
                : null,
        ]);

        return response()->json(['data' => $this->development->plan($plan->load(['goals', 'author', 'organization']), $plan->athleteProfile)], 201);
    }

    public function updateGoal(Request $request, DevelopmentGoal $goal): JsonResponse
    {
        $plan = $goal->plan;
        $this->authorizeCoach($request, $plan);
        $validated = $request->validate([
            'title' => ['sometimes', 'string', 'min:3', 'max:160'],
            'target_value' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:1000'],
            'due_on' => ['nullable', 'date'],
            'status' => ['sometimes', Rule::enum(DevelopmentGoalStatus::class)],
            'coach_comment' => ['nullable', 'string', 'max:500'],
        ]);
        if (isset($validated['status'])) {
            $validated['achieved_at'] = $validated['status'] === DevelopmentGoalStatus::Achieved->value ? ($goal->achieved_at ?? now()) : null;
        }
        $goal->update($validated);

        return response()->json(['data' => $this->development->plan($plan->load(['goals', 'author', 'organization']), $plan->athleteProfile)]);
    }

    public function destroyGoal(Request $request, DevelopmentGoal $goal): Response
    {
        $this->authorizeCoach($request, $goal->plan);
        $goal->delete();

        return response()->noContent();
    }

    private function authorizeCoach(Request $request, DevelopmentPlan $plan): void
    {
        abort_unless($request->user()->isCoachFor($plan->athleteProfile), 403, 'Only the athlete’s coaches change development plans.');
    }
}
