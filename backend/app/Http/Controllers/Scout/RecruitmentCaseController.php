<?php

namespace App\Http\Controllers\Scout;

use App\Enums\RecruitmentStage;
use App\Http\Controllers\Controller;
use App\Http\Resources\Scout\RecruitmentCaseResource;
use App\Models\AthleteProfile;
use App\Models\RecruitmentCase;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * A scout's private recruitment pipeline: athletes move from discovered to selected or not selected, with dates,
 * notes and a follow-up reminder. Nobody else, the athlete included, can see a scout's pipeline.
 */
class RecruitmentCaseController extends Controller implements HasMiddleware
{
    /** Only approved scouts, club coaches, verified club admins and administrators recruit athletes. */
    public static function middleware(): array
    {
        return [
            new Middleware(function (Request $request, Closure $next) {
                abort_unless($request->user()?->canViewTalent(), 403, 'Only verified scouts, coaches and clubs can use the recruitment workspace.');

                return $next($request);
            }),
        ];
    }

    public function index(Request $request): AnonymousResourceCollection
    {
        $validated = $request->validate(['stage' => ['nullable', Rule::enum(RecruitmentStage::class)]]);

        $cases = RecruitmentCase::query()
            ->whereBelongsTo($request->user(), 'scout')
            ->whereHas('athleteProfile', fn ($athletes) => $athletes->published())
            ->when($validated['stage'] ?? null, fn ($query, string $stage) => $query->where('stage', $stage))
            ->with('athleteProfile.sports')
            ->latest('stage_changed_at')
            ->get();

        return RecruitmentCaseResource::collection($cases)->additional([
            'meta' => ['stages' => array_map(fn (RecruitmentStage $stage): array => [
                'value' => $stage->value,
                'label' => $stage->label(),
            ], RecruitmentStage::cases())],
        ]);
    }

    public function show(Request $request, RecruitmentCase $recruitmentCase): RecruitmentCaseResource
    {
        $this->ensureOwner($request, $recruitmentCase);

        return new RecruitmentCaseResource($recruitmentCase->load(['athleteProfile.sports', 'history']));
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'athlete_profile_id' => ['required', 'integer'],
            'stage' => ['nullable', Rule::enum(RecruitmentStage::class)],
            'notes' => ['nullable', 'string', 'max:5000'],
        ]);
        $scout = $request->user();
        $athlete = AthleteProfile::query()->published()->find($validated['athlete_profile_id']);

        if (! $athlete) {
            throw ValidationException::withMessages(['athlete_profile_id' => 'This athlete is not available.']);
        }

        if (RecruitmentCase::query()->whereBelongsTo($scout, 'scout')->where('athlete_profile_id', $athlete->id)->exists()) {
            throw ValidationException::withMessages(['athlete_profile_id' => 'This athlete is already in your pipeline.']);
        }

        $case = DB::transaction(function () use ($scout, $athlete, $validated): RecruitmentCase {
            $case = new RecruitmentCase(['athlete_profile_id' => $athlete->id, 'notes' => $validated['notes'] ?? null]);
            $case->scout()->associate($scout);
            $case->moveTo(RecruitmentStage::tryFrom($validated['stage'] ?? '') ?? RecruitmentStage::Discovered, $scout);

            return $case;
        });

        return (new RecruitmentCaseResource($case->load(['athleteProfile.sports', 'history'])))
            ->response()
            ->setStatusCode(201);
    }

    public function update(Request $request, RecruitmentCase $recruitmentCase): RecruitmentCaseResource
    {
        $this->ensureOwner($request, $recruitmentCase);
        $validated = $request->validate([
            'stage' => ['sometimes', Rule::enum(RecruitmentStage::class)],
            'stage_note' => ['nullable', 'string', 'max:500'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:5000'],
            'follow_up_on' => ['sometimes', 'nullable', 'date', 'after_or_equal:today'],
            'follow_up_note' => ['sometimes', 'nullable', 'string', 'max:200'],
        ], [
            'follow_up_on.after_or_equal' => 'Choose today or a later date for the follow-up.',
        ]);

        DB::transaction(function () use ($request, $recruitmentCase, $validated): void {
            $recruitmentCase->fill(array_intersect_key($validated, array_flip(['notes', 'follow_up_on', 'follow_up_note'])));
            if ($recruitmentCase->isDirty('follow_up_on')) {
                $recruitmentCase->reminded_at = null;
            }
            $recruitmentCase->save();

            if (isset($validated['stage'])) {
                $recruitmentCase->moveTo(RecruitmentStage::from($validated['stage']), $request->user(), $validated['stage_note'] ?? null);
            }
        });

        return new RecruitmentCaseResource($recruitmentCase->load(['athleteProfile.sports', 'history']));
    }

    public function destroy(Request $request, RecruitmentCase $recruitmentCase): Response
    {
        $this->ensureOwner($request, $recruitmentCase);
        $recruitmentCase->delete();

        return response()->noContent();
    }

    /** Another scout's case is reported as missing, so its existence is not revealed. */
    private function ensureOwner(Request $request, RecruitmentCase $recruitmentCase): void
    {
        abort_unless($recruitmentCase->user_id === $request->user()->id, 404);
    }
}
