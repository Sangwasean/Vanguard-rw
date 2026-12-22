<?php

namespace App\Http\Controllers\Spotlights;

use App\Enums\SpotlightCategory;
use App\Enums\SpotlightStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\SaveAthleteDraftRequest;
use App\Http\Resources\Spotlights\SpotlightResource;
use App\Models\Spotlight;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

/**
 * The public spotlight page, and the family's side: approving a minor's spotlight or taking one down.
 */
class SpotlightController extends Controller
{
    /** How long a spotlight stays on the public page. */
    public const SHOWN_FOR_DAYS = 60;

    public function index(Request $request): AnonymousResourceCollection
    {
        $validated = $request->validate([
            'category' => ['nullable', Rule::enum(SpotlightCategory::class)],
            'sport' => ['nullable', Rule::in(array_keys(SaveAthleteDraftRequest::POSITIONS))],
        ]);

        $spotlights = Spotlight::query()
            ->published()
            ->where('published_at', '>=', now()->subDays(self::SHOWN_FOR_DAYS))
            ->where(fn ($query) => $query->whereNotNull('organization_id')->orWhereHas('athleteProfile', fn ($athletes) => $athletes->published()))
            ->when($validated['category'] ?? null, fn ($query, string $category) => $query->where('category', $category))
            ->when($validated['sport'] ?? null, fn ($query, string $sport) => $query->where('sport', $sport))
            ->with(['athleteProfile.sports', 'organization'])
            ->latest('published_at')
            ->limit(100)
            ->get();

        return SpotlightResource::collection($spotlights);
    }

    /** Spotlights for the signed-in family's athletes, in every status. */
    public function mine(Request $request): AnonymousResourceCollection
    {
        $spotlights = Spotlight::query()
            ->whereHas('athleteProfile', fn ($athletes) => $athletes->where('owner_id', $request->user()->id)->whereNotNull('owner_confirmed_at'))
            ->with('athleteProfile.sports')
            ->latest('id')
            ->limit(100)
            ->get();

        return SpotlightResource::collection($spotlights);
    }

    public function approve(Request $request, Spotlight $spotlight): SpotlightResource
    {
        $this->authorizeFamily($request, $spotlight, SpotlightStatus::AwaitingGuardian);
        $spotlight->publish($request->user());

        return new SpotlightResource($spotlight->load('athleteProfile.sports'));
    }

    public function decline(Request $request, Spotlight $spotlight): SpotlightResource
    {
        $this->authorizeFamily($request, $spotlight, SpotlightStatus::AwaitingGuardian);
        $spotlight->update(['status' => SpotlightStatus::Declined, 'decided_by_id' => $request->user()->id, 'decided_at' => now()]);

        return new SpotlightResource($spotlight->load('athleteProfile.sports'));
    }

    /** The family can take a published spotlight down at any time. */
    public function withdraw(Request $request, Spotlight $spotlight): SpotlightResource
    {
        $this->authorizeFamily($request, $spotlight, SpotlightStatus::Published);
        $spotlight->update(['status' => SpotlightStatus::Withdrawn, 'decided_by_id' => $request->user()->id, 'decided_at' => now()]);

        return new SpotlightResource($spotlight->load('athleteProfile.sports'));
    }

    private function authorizeFamily(Request $request, Spotlight $spotlight, SpotlightStatus $from): void
    {
        $athlete = $spotlight->athleteProfile;
        abort_unless($athlete && $athlete->owner_id === $request->user()->id && $athlete->owner_confirmed_at !== null, 403, 'Only the athlete’s family can decide on this spotlight.');
        abort_unless($spotlight->status === $from, 422, 'This spotlight has already been decided.');
    }
}
