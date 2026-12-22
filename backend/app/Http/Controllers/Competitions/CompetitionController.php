<?php

namespace App\Http\Controllers\Competitions;

use App\Enums\CompetitionFormat;
use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Requests\SaveAthleteDraftRequest;
use App\Models\AthleteProfile;
use App\Models\Competition;
use App\Models\CompetitionSeason;
use App\Models\Event;
use App\Models\Organization;
use App\Services\Competitions\CompetitionSchedule;
use App\Services\Competitions\CompetitionTable;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Leagues, tournaments and cups. Anyone can read a competition's table and results; platform admins and the admins of
 * the organising organisation manage seasons, teams and which matches count.
 */
class CompetitionController extends Controller
{
    public function __construct(private readonly CompetitionTable $table, private readonly CompetitionSchedule $schedule) {}

    public function index(Request $request): JsonResponse
    {
        $sport = $request->validate(['sport' => ['nullable', Rule::in(array_keys(SaveAthleteDraftRequest::POSITIONS))]])['sport'] ?? null;

        $competitions = Competition::query()
            ->when($sport, fn ($query, string $value) => $query->where('sport', $value))
            ->with(['organization', 'seasons' => fn ($query) => $query->withCount('teams')])
            ->orderBy('name')
            ->limit(200)
            ->get();

        return response()->json(['data' => $competitions->map(fn (Competition $competition): array => [
            ...$this->summary($competition),
            'currentSeason' => ($season = $competition->seasons->first()) ? ['id' => (string) $season->id, 'name' => $season->name, 'teams' => $season->teams_count] : null,
        ])->all()]);
    }

    public function show(Request $request, Competition $competition): JsonResponse
    {
        $competition->load(['organization', 'seasons']);
        $seasonId = $request->validate(['season' => ['nullable', 'integer']])['season'] ?? null;
        $season = $seasonId ? $competition->seasons->firstWhere('id', $seasonId) : $competition->seasons->first();
        abort_if($seasonId && ! $season, 404);
        $season?->load(['teams', 'competition']);
        $canManage = $competition->isManagedBy($request->user('sanctum'));

        return response()->json([
            'data' => [
                ...$this->summary($competition),
                'seasons' => $competition->seasons->map(fn (CompetitionSeason $item): array => ['id' => (string) $item->id, 'name' => $item->name, 'division' => $item->division, 'parentSeasonId' => $item->parent_season_id])->all(),
                'season' => $season ? [
                    'id' => (string) $season->id,
                    'name' => $season->name,
                    'division' => $season->division,
                    'startsOn' => $season->starts_on->toDateString(),
                    'endsOn' => $season->ends_on?->toDateString(),
                    'pointsForWin' => $season->points_for_win,
                    'pointsForDraw' => $season->points_for_draw,
                    'teams' => $season->teams->map(fn (Organization $team): array => ['id' => (string) $team->id, 'slug' => $team->slug, 'name' => $team->name])->all(),
                    ...$this->table->for($season, $canManage),
                ] : null,
            ],
            'meta' => ['canManage' => $canManage],
        ]);
    }

    public function teamHistory(Competition $competition, Organization $organization): JsonResponse
    {
        $seasons = $competition->seasons()->whereHas('teams', fn ($query) => $query->whereKey($organization->id))
            ->with(['teams', 'matches.gameBoard'])->get();

        return response()->json(['data' => $this->table->teamHistory($seasons, $organization)]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'min:3', 'max:120'],
            'sport' => ['required', Rule::in(array_keys(SaveAthleteDraftRequest::POSITIONS))],
            'format' => ['required', Rule::enum(CompetitionFormat::class)],
            'age_group' => ['nullable', 'string', 'max:20'],
            'gender' => ['nullable', Rule::in(['MALE', 'FEMALE', 'MIXED'])],
            'organization' => ['required', 'string', Rule::exists('organizations', 'slug')],
            'description' => ['nullable', 'string', 'max:2000'],
        ]);
        $organization = Organization::where('slug', $validated['organization'])->firstOrFail();
        abort_unless($request->user()->hasRole(Role::SuperAdmin) || $organization->isAdministeredBy($request->user()), 403, 'Only the organisation’s admins can create its competitions.');
        abort_unless($request->user()->hasRole(Role::SuperAdmin) || $organization->verified_at !== null, 403, 'The organisation must be verified before it runs competitions.');

        $competition = Competition::create([
            ...collect($validated)->except('organization')->all(),
            'organization_id' => $organization->id,
            'slug' => $this->uniqueSlug($validated['name']),
            'created_by_id' => $request->user()->id,
        ]);

        return response()->json(['data' => $this->summary($competition->load('organization'))], 201);
    }

    public function storeSeason(Request $request, Competition $competition): JsonResponse
    {
        $this->authorizeManager($request, $competition);
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:40', Rule::unique('competition_seasons')->where('competition_id', $competition->id)],
            'starts_on' => ['required_without:parent_season_id', 'nullable', 'date'],
            'ends_on' => ['nullable', 'date', 'after:starts_on'],
            'points_for_win' => ['sometimes', 'integer', 'between:1,5'],
            'points_for_draw' => ['sometimes', 'integer', 'between:0,3'],
            'parent_season_id' => ['nullable', 'integer', 'required_with:division'],
            'division' => ['nullable', 'string', 'max:20', 'required_with:parent_season_id'],
        ]);
        if (isset($validated['parent_season_id'])) {
            $parent = $competition->seasons()->whereNull('parent_season_id')->findOrFail($validated['parent_season_id']);
            $validated['starts_on'] = $parent->starts_on;
            $validated['ends_on'] = $parent->ends_on;
        }
        $season = $competition->seasons()->create($validated);

        return response()->json(['data' => ['id' => (string) $season->id, 'name' => $season->name]], 201);
    }

    public function generateSchedule(Request $request, CompetitionSeason $season): Response
    {
        $this->authorizeManager($request, $season->competition);
        $timing = $request->validate([
            'first_kickoff' => ['nullable', 'date', 'required_with:venue'],
            'venue' => ['nullable', 'string', 'max:120', 'required_with:first_kickoff'],
            'round_interval_days' => ['nullable', 'integer', 'min:1', 'max:30'],
        ]);
        DB::transaction(function () use ($season, $timing): void {
            $season = CompetitionSeason::query()->lockForUpdate()->findOrFail($season->id);
            abort_if($season->schedule !== null, 409, 'This season already has a schedule.');
            $teams = $season->teams()->orderBy('organizations.id')->pluck('organizations.id')->all();
            abort_unless(count($teams) >= 2 && count($teams) <= 64, 422, 'Add between 2 and 64 teams first.');
            $fixtures = $this->schedule->generate($teams, $season->competition->format !== CompetitionFormat::League);
            if (isset($timing['first_kickoff'])) {
                $first = CarbonImmutable::parse($timing['first_kickoff'], 'Africa/Kigali')->setTimezone('Africa/Kigali');
                $slots = [];
                foreach ($fixtures as &$fixture) {
                    $round = $fixture['round'];
                    $slots[$round] = ($slots[$round] ?? 0) + 1;
                    $date = $first->addDays(($round - 1) * ($timing['round_interval_days'] ?? 7))->addHours(($slots[$round] - 1) * 2);
                    abort_if($date->toDateString() < $season->starts_on->toDateString()
                        || ($season->ends_on && $date->toDateString() > $season->ends_on->toDateString()), 422, 'The fixture schedule must fit within the season dates.');
                    abort_if($date->toDateString() !== $first->addDays(($round - 1) * ($timing['round_interval_days'] ?? 7))->toDateString(),
                        422, 'Choose an earlier kickoff or fewer teams for one venue.');
                    $fixture['planned_at'] = $date->toIso8601String();
                    $fixture['venue'] = $timing['venue'];
                }
                unset($fixture);
            }
            $season->forceFill(['schedule' => $fixtures])->save();
        });

        return response()->noContent();
    }

    public function recordTieBreaker(Request $request, CompetitionSeason $season, int $slot): Response
    {
        $this->authorizeManager($request, $season->competition);
        abort_if($season->competition->format === CompetitionFormat::League, 422);
        $validated = $request->validate(['winner_id' => ['required', 'integer'], 'event_id' => ['required', 'integer']]);

        DB::transaction(function () use ($season, $slot, $validated): void {
            $season = CompetitionSeason::query()->lockForUpdate()->with('teams')->findOrFail($season->id);
            $fixtures = collect($this->schedule->resolve($season, $season->matches()->with('gameBoard')->get()));
            $fixture = $fixtures->firstWhere('id', $slot);
            $winner = (int) $validated['winner_id'];
            abort_unless($fixture && $fixture['tied'] && (int) $fixture['eventId'] === (int) $validated['event_id']
                && in_array($winner, [$fixture['homeId'], $fixture['awayId']], true), 422, 'Select a team from the finalized tied match.');
            abort_if($fixtures->contains(fn (array $next): bool => $next['eventId'] !== null
                && in_array($slot, [$next['homeFrom'], $next['awayFrom']], true)), 409, 'The next round already has a match.');
            $schedule = $season->schedule;
            $schedule[$slot - 1]['tieBreakers'][$fixture['eventId']] = $winner;
            $season->forceFill(['schedule' => $schedule])->save();
        });

        return response()->noContent();
    }

    public function storeAward(Request $request, CompetitionSeason $season): Response
    {
        $this->authorizeManager($request, $season->competition);
        $validated = $request->validate(['label' => ['required', 'string', 'max:80'], 'athlete' => ['required', 'string', 'max:120']]);
        $athlete = AthleteProfile::query()->published()->where('slug', $validated['athlete'])->firstOrFail();

        DB::transaction(function () use ($season, $athlete, $validated): void {
            $season = CompetitionSeason::query()->lockForUpdate()->findOrFail($season->id);
            abort_unless($season->matches()->whereNull('cancelled_at')->whereHas('gameBoard', fn ($query) => $query->final())
                ->whereHas('lineupEntries', fn ($query) => $query->where('athlete_profile_id', $athlete->id))->exists(), 422,
                'Select an athlete from a finalized season match lineup.');
            $awards = collect($season->awards ?? [])->keyBy(fn (array $award): string => mb_strtolower($award['label']));
            $awards->put(mb_strtolower($validated['label']), ['label' => $validated['label'], 'athleteId' => $athlete->id]);
            abort_if($awards->count() > 30, 422, 'A season can have up to 30 awards.');
            $season->forceFill(['awards' => $awards->values()->all()])->save();
        });

        return response()->noContent();
    }

    public function addTeam(Request $request, CompetitionSeason $season): Response
    {
        $this->authorizeManager($request, $season->competition);
        $validated = $request->validate(['organization' => ['required', 'string', Rule::exists('organizations', 'slug')]]);
        DB::transaction(function () use ($season, $validated): void {
            $season = CompetitionSeason::query()->lockForUpdate()->findOrFail($season->id);
            abort_if($season->schedule !== null, 409, 'Teams are locked after generating the schedule.');
            $season->teams()->syncWithoutDetaching([Organization::where('slug', $validated['organization'])->value('id')]);
        });

        return response()->noContent();
    }

    public function removeTeam(Request $request, CompetitionSeason $season, Organization $organization): Response
    {
        $this->authorizeManager($request, $season->competition);
        DB::transaction(function () use ($season, $organization): void {
            $season = CompetitionSeason::query()->lockForUpdate()->findOrFail($season->id);
            abort_if($season->schedule !== null, 409, 'Teams are locked after generating the schedule.');
            $season->teams()->detach($organization->id);
        });

        return response()->noContent();
    }

    /**
     * Matches that could count for the season: the competition's sport, between two of its teams, in its dates, and
     * not already in another season.
     */
    public function candidateMatches(Request $request, CompetitionSeason $season): JsonResponse
    {
        $this->authorizeManager($request, $season->competition);
        $teamIds = $season->teams()->pluck('organizations.id');

        $matches = Event::query()
            ->where('type', 'MATCH')
            ->where('sport', $season->competition->sport)
            ->whereNull('competition_season_id')
            ->whereNull('cancelled_at')
            ->whereIn('organization_id', $teamIds)
            ->whereIn('opponent_organization_id', $teamIds)
            ->where('starts_at', '>=', $season->starts_on->copy()->startOfDay())
            ->when($season->ends_on, fn ($query) => $query->where('starts_at', '<=', $season->ends_on->copy()->endOfDay()))
            ->with(['organization', 'opponentOrganization'])
            ->orderBy('starts_at')
            ->limit(200)
            ->get();

        return response()->json(['data' => $matches->map(fn (Event $match): array => [
            'id' => (string) $match->id,
            'startsAt' => $match->starts_at?->toIso8601String(),
            'home' => $match->organization?->name,
            'away' => $match->opponentOrganization?->name,
        ])->all()]);
    }

    public function attachMatch(Request $request, CompetitionSeason $season, Event $event): Response
    {
        $this->authorizeManager($request, $season->competition);
        DB::transaction(function () use ($season, $event): void {
            $season = CompetitionSeason::query()->lockForUpdate()->findOrFail($season->id);
            $event = Event::query()->lockForUpdate()->findOrFail($event->id);
            $teamIds = $season->teams()->pluck('organizations.id');
            if ($event->type !== 'MATCH' || $event->sport !== $season->competition->sport || $event->isCancelled()
                || $event->organization_id === $event->opponent_organization_id
                || ! $teamIds->contains($event->organization_id) || ! $teamIds->contains($event->opponent_organization_id)) {
                throw ValidationException::withMessages(['event' => 'Only active matches in this sport between two teams in the season can count.']);
            }
            if ($event->starts_at->lt($season->starts_on->copy()->startOfDay())
                || ($season->ends_on && $event->starts_at->gt($season->ends_on->copy()->endOfDay()))) {
                throw ValidationException::withMessages(['event' => 'The match date must be within the season.']);
            }
            if ($event->competition_season_id !== null && $event->competition_season_id !== $season->id) {
                throw ValidationException::withMessages(['event' => 'This match already counts for another competition.']);
            }

            $event->forceFill(['competition_season_id' => $season->id])->save();
        });

        return response()->noContent();
    }

    public function detachMatch(Request $request, CompetitionSeason $season, Event $event): Response
    {
        $this->authorizeManager($request, $season->competition);
        DB::transaction(function () use ($season, $event): void {
            $event = Event::query()->lockForUpdate()->findOrFail($event->id);
            abort_unless($event->competition_season_id === $season->id, 404);
            $event->forceFill(['competition_season_id' => null])->save();
        });

        return response()->noContent();
    }

    /** @return array<string, mixed> */
    private function summary(Competition $competition): array
    {
        return [
            'slug' => $competition->slug,
            'name' => $competition->name,
            'sport' => $competition->sport,
            'format' => $competition->format->value,
            'formatLabel' => $competition->format->label(),
            'ageGroup' => $competition->age_group,
            'gender' => $competition->gender,
            'description' => $competition->description,
            'organization' => ['slug' => $competition->organization->slug, 'name' => $competition->organization->name],
        ];
    }

    private function authorizeManager(Request $request, Competition $competition): void
    {
        abort_unless($competition->isManagedBy($request->user()), 403, 'Only the competition’s organisers can change it.');
    }

    private function uniqueSlug(string $name): string
    {
        $base = Str::limit(Str::slug($name), 100, '') ?: 'competition';
        $slug = $base;
        while (Competition::where('slug', $slug)->exists()) {
            $slug = $base.'-'.Str::lower(Str::random(4));
        }

        return $slug;
    }
}
