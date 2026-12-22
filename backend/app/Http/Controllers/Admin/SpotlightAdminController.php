<?php

namespace App\Http\Controllers\Admin;

use App\Enums\SpotlightCategory;
use App\Enums\SpotlightStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\SaveAthleteDraftRequest;
use App\Http\Resources\Spotlights\SpotlightResource;
use App\Models\AthleteProfile;
use App\Models\Spotlight;
use App\Services\Notifications\Notifier;
use App\Services\Spotlights\SpotlightSuggestions;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Platform admins choose who is featured, starting from suggestions built from verified match data. A minor's
 * spotlight waits for their guardian's approval; an adult's goes live straight away.
 */
class SpotlightAdminController extends Controller
{
    public function __construct(private readonly SpotlightSuggestions $suggestions, private readonly Notifier $notifier) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $status = $request->validate(['status' => ['nullable', Rule::enum(SpotlightStatus::class)]])['status'] ?? null;

        return SpotlightResource::collection(Spotlight::query()
            ->when($status, fn ($query, string $value) => $query->where('status', $value))
            ->with(['athleteProfile.sports', 'organization'])
            ->latest('id')
            ->limit(200)
            ->get());
    }

    public function suggestions(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'category' => ['required', Rule::enum(SpotlightCategory::class)],
            'sport' => ['required', Rule::in(array_keys(SaveAthleteDraftRequest::POSITIONS))],
        ]);

        return response()->json(['data' => $this->suggestions->for(SpotlightCategory::from($validated['category']), $validated['sport'])]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'category' => ['required', Rule::enum(SpotlightCategory::class)],
            'sport' => ['required', Rule::in(array_keys(SaveAthleteDraftRequest::POSITIONS))],
            'athlete_profile_id' => ['required_unless:category,TEAM_OF_THE_WEEK', 'prohibited_if:category,TEAM_OF_THE_WEEK', 'integer'],
            'organization_id' => ['required_if:category,TEAM_OF_THE_WEEK', 'prohibited_unless:category,TEAM_OF_THE_WEEK', 'integer'],
            'headline' => ['nullable', 'string', 'max:120'],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);
        $category = SpotlightCategory::from($validated['category']);
        if ($category === SpotlightCategory::TeamOfTheWeek) {
            $result = $this->suggestions->for($category, $validated['sport']);
            $team = collect($result['suggestions'])->firstWhere('team.id', (string) $validated['organization_id']);
            if (! $team || $team['alreadyFeatured']) {
                throw ValidationException::withMessages(['organization_id' => 'Choose an eligible team that has not been featured this period.']);
            }
            $spotlight = Spotlight::createOrFirst([
                'category' => $category, 'organization_id' => $validated['organization_id'],
                'sport' => $validated['sport'], 'period_start' => $result['periodStart'],
            ], [
                'period_end' => $result['periodEnd'], 'headline' => $validated['headline'] ?? $team['headline'],
                'reason' => $validated['reason'] ?? $team['reason'], 'stats' => $team['stats'],
                'status' => SpotlightStatus::Published, 'published_at' => now(), 'created_by_id' => $request->user()->id,
            ]);
            abort_unless($spotlight->wasRecentlyCreated, 409, 'This team has already been featured this period.');

            return (new SpotlightResource($spotlight->load('organization')))->response()->setStatusCode(201);
        }
        $athlete = AthleteProfile::query()->published()->find($validated['athlete_profile_id']);
        if (! $athlete) {
            throw ValidationException::withMessages(['athlete_profile_id' => 'This athlete is not available.']);
        }
        if ($athlete->isMinor() && ($athlete->owner_id === null || $athlete->isAwaitingOwner())) {
            throw ValidationException::withMessages(['athlete_profile_id' => 'A minor can only be featured once their family has claimed the profile and can approve it.']);
        }

        $result = $this->suggestions->for($category, $validated['sport'], null, $athlete->id);
        $suggestion = $result['suggestions'][0] ?? null;
        if (! $suggestion) {
            throw ValidationException::withMessages(['athlete_profile_id' => 'This athlete’s verified matches do not meet the rule for '.mb_strtolower($category->label()).' in this period.']);
        }
        if (Spotlight::query()->where('category', $category)->where('athlete_profile_id', $athlete->id)->whereDate('period_start', $result['periodStart'])->exists()) {
            throw ValidationException::withMessages(['athlete_profile_id' => 'This athlete is already featured in this category for this period.']);
        }

        $spotlight = Spotlight::create([
            'category' => $category,
            'athlete_profile_id' => $athlete->id,
            'sport' => $validated['sport'],
            'period_start' => $result['periodStart'],
            'period_end' => $result['periodEnd'],
            'headline' => trim($validated['headline'] ?? '') ?: $suggestion['headline'],
            'reason' => trim($validated['reason'] ?? '') ?: $suggestion['reason'],
            'stats' => $suggestion['stats'],
            'status' => SpotlightStatus::AwaitingGuardian,
            'created_by_id' => $request->user()->id,
        ]);

        if ($athlete->isMinor()) {
            $this->notifier->spotlightNeedsApproval($spotlight);
        } else {
            $spotlight->publish($request->user());
            $this->notifier->spotlightPublished($spotlight);
        }

        return (new SpotlightResource($spotlight->load('athleteProfile.sports')))->response()->setStatusCode(201);
    }

    public function withdraw(Request $request, Spotlight $spotlight): SpotlightResource
    {
        abort_if(in_array($spotlight->status, [SpotlightStatus::Declined, SpotlightStatus::Withdrawn], true), 422, 'This spotlight is not live.');
        $spotlight->update(['status' => SpotlightStatus::Withdrawn, 'decided_by_id' => $request->user()->id, 'decided_at' => now()]);

        return new SpotlightResource($spotlight->load(['athleteProfile.sports', 'organization']));
    }
}
