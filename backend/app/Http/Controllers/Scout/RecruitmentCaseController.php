<?php

namespace App\Http\Controllers\Scout;

use App\Enums\RecruitmentStage;
use App\Http\Controllers\Controller;
use App\Http\Resources\Scout\RecruitmentCaseResource;
use App\Models\AthleteProfile;
use App\Models\RecruitmentCase;
use App\Models\User;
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
            ->where(fn ($query) => $query->whereBelongsTo($request->user(), 'scout')->orWhere('assigned_to_id', $request->user()->id))
            ->whereHas('athleteProfile', fn ($athletes) => $athletes->published())
            ->when($validated['stage'] ?? null, fn ($query, string $stage) => $query->where('stage', $stage))
            ->with(['athleteProfile.sports', 'assignee'])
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
        $this->ensureAccess($request, $recruitmentCase);

        return new RecruitmentCaseResource($recruitmentCase->load(['athleteProfile.sports', 'history', 'assignee']));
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
        $this->ensureAccess($request, $recruitmentCase);
        $validated = $request->validate([
            'stage' => ['sometimes', Rule::enum(RecruitmentStage::class)],
            'stage_note' => ['nullable', 'string', 'max:500'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:5000'],
            'follow_up_on' => ['sometimes', 'nullable', 'date', 'after_or_equal:today'],
            'follow_up_note' => ['sometimes', 'nullable', 'string', 'max:200'],
            'assignee_email' => ['sometimes', 'nullable', 'email', 'max:254'],
        ], [
            'follow_up_on.after_or_equal' => 'Choose today or a later date for the follow-up.',
        ]);

        $recruitmentCase = DB::transaction(function () use ($request, $recruitmentCase, $validated): RecruitmentCase {
            $recruitmentCase = RecruitmentCase::query()->lockForUpdate()->findOrFail($recruitmentCase->id);
            $this->ensureAccess($request, $recruitmentCase);
            if (array_key_exists('assignee_email', $validated)) {
                $this->ensureOwner($request, $recruitmentCase);
                $email = $validated['assignee_email'];
                $assignee = $email === null ? null : User::query()->where('email', mb_strtolower($email))->first();
                if ($email !== null && (! $assignee?->canViewTalent() || $assignee->id === $request->user()->id)) {
                    throw ValidationException::withMessages(['assignee_email' => 'Choose another account with approved scouting workspace access.']);
                }
                $recruitmentCase->assigned_to_id = $assignee?->id;
            }
            $recruitmentCase->fill(array_intersect_key($validated, array_flip(['notes', 'follow_up_on', 'follow_up_note'])));
            if ($recruitmentCase->isDirty(['follow_up_on', 'assigned_to_id'])) {
                $recruitmentCase->reminded_at = null;
            }
            $recruitmentCase->save();

            if (isset($validated['stage'])) {
                $recruitmentCase->moveTo(RecruitmentStage::from($validated['stage']), $request->user(), $validated['stage_note'] ?? null);
            }

            return $recruitmentCase;
        });

        return new RecruitmentCaseResource($recruitmentCase->load(['athleteProfile.sports', 'history', 'assignee']));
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

    private function ensureAccess(Request $request, RecruitmentCase $case): void
    {
        $userId = $request->user()->id;
        abort_unless(($case->user_id === $userId || $case->assigned_to_id === $userId)
            && $case->athleteProfile->isPublished(), 404);
    }
}
