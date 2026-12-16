<?php

namespace App\Http\Controllers;

use App\Enums\RosterInitiator;
use App\Enums\RosterStatus;
use App\Http\Resources\RosterAthleteResource;
use App\Http\Resources\RosterEntryResource;
use App\Models\AthleteProfile;
use App\Models\Event;
use App\Models\Organization;
use App\Models\OrganizationAnnouncement;
use App\Models\OrganizationRosterEntry;
use App\Services\Rankings\RankingService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Gate;

/**
 * Everything a club or academy admin needs at a glance in one request: headline counts, the best-ranked athletes,
 * join requests waiting for an answer, upcoming fixtures, recent results and a short activity log.
 */
class OrganizationOverviewController extends Controller
{
    private const TOP_ATHLETES = 5;

    private const REQUESTS = 5;

    private const UPCOMING = 4;

    private const RESULTS = 3;

    private const ACTIVITY = 8;

    public function __construct(private readonly RankingService $rankingService) {}

    public function __invoke(Request $request, Organization $organization): JsonResponse
    {
        Gate::authorize('manage', $organization);
        $organization->loadCount(['followers', 'coaches', 'registrars']);

        $entries = $organization->rosterEntries()
            ->where('status', '!=', RosterStatus::Removed)
            ->with('athleteProfile.sports')
            ->latest('id')
            ->get();
        $confirmed = $entries->where('status', RosterStatus::Confirmed);
        $requests = $entries->filter(fn (OrganizationRosterEntry $entry): bool => $entry->status === RosterStatus::Pending && $entry->isGuardianRequest());
        $invitations = $entries->filter(fn (OrganizationRosterEntry $entry): bool => $entry->status === RosterStatus::Pending && ! $entry->isGuardianRequest());

        $fixtures = Event::query()
            ->where(fn (Builder $query) => $query->where('organization_id', $organization->id)->orWhere('opponent_organization_id', $organization->id))
            ->whereNotNull('published_at')
            ->whereNull('cancelled_at');
        // Live matches first, then what is still to come. A finished match leaves the list even before its end time.
        $comingUp = (clone $fixtures)->where('ends_at', '>=', now())
            ->whereDoesntHave('gameBoard', fn (Builder $board) => $board->whereNotNull('finalized_at'));
        $upcoming = (clone $comingUp)->with(['organization', 'opponentOrganization'])
            ->orderByRaw('started_at is null')->orderBy('starts_at')->limit(self::UPCOMING)->get();
        $upcomingCount = $comingUp->count();
        $results = (clone $fixtures)->where('type', 'MATCH')
            ->whereHas('gameBoard', fn (Builder $board) => $board->whereNotNull('finalized_at'))
            ->with(['organization', 'opponentOrganization', 'gameBoard'])
            ->get()
            ->sortByDesc(fn (Event $event) => $event->gameBoard->finalized_at)
            ->take(self::RESULTS)
            ->values();

        return response()->json([
            'data' => [
                'organization' => [
                    'slug' => $organization->slug,
                    'name' => $organization->name,
                    'type' => $organization->type->value,
                    'verified' => $organization->verified_at !== null,
                    'district' => $organization->district,
                    'keepsRoster' => $organization->type->keepsRoster(),
                ],
                'counts' => [
                    'athletes' => $confirmed->count(),
                    'requests' => $requests->count(),
                    'invitations' => $invitations->count(),
                    'followers' => $organization->followers_count,
                    'coaches' => $organization->coaches_count,
                    'registrars' => $organization->registrars_count,
                    'upcoming' => $upcomingCount,
                ],
                'topAthletes' => $this->topAthletes($confirmed->pluck('athleteProfile')->filter()->values(), $request),
                'requests' => RosterEntryResource::collection($requests->take(self::REQUESTS)->values())->resolve($request),
                'upcoming' => $upcoming->map(fn (Event $event): array => $this->fixture($event, $organization))->all(),
                'results' => $results->map(fn (Event $event): array => $this->result($event, $organization))->all(),
                'activity' => $this->activity($organization, $entries, $results),
            ],
        ])->header('Cache-Control', 'private, no-store');
    }

    /**
     * The roster's best national ranks, strongest first: a lower share of the table ahead of the athlete wins.
     *
     * @param  Collection<int, AthleteProfile>  $athletes
     * @return list<array<string, mixed>>
     */
    private function topAthletes(Collection $athletes, Request $request): array
    {
        $ranks = $this->rankingService->bestRanksFor($athletes);

        return $athletes
            ->filter(fn (AthleteProfile $athlete): bool => ($ranks[$athlete->id] ?? null) !== null)
            ->sortBy([
                fn (AthleteProfile $a, AthleteProfile $b): int => ($ranks[$a->id]['rank'] / max(1, $ranks[$a->id]['total'])) <=> ($ranks[$b->id]['rank'] / max(1, $ranks[$b->id]['total'])),
                fn (AthleteProfile $a, AthleteProfile $b): int => $ranks[$a->id]['rank'] <=> $ranks[$b->id]['rank'],
            ])
            ->take(self::TOP_ATHLETES)
            ->map(fn (AthleteProfile $athlete): array => [
                'athlete' => (new RosterAthleteResource($athlete))->resolve($request),
                'rank' => $ranks[$athlete->id],
            ])
            ->values()
            ->all();
    }

    /** @return array<string, mixed> */
    private function fixture(Event $event, Organization $organization): array
    {
        $isMatch = $event->type === 'MATCH';
        $opponent = $isMatch
            ? ($event->organization_id === $organization->id ? $event->opponentOrganization : $event->organization)
            : null;

        return [
            'id' => (string) $event->id,
            'title' => $event->title,
            'type' => $event->type,
            'sport' => $event->sport,
            'startsAt' => $event->starts_at?->toIso8601String(),
            'venue' => $event->venue_name,
            'district' => $event->district,
            'opponent' => $opponent?->name,
            'home' => $isMatch ? $event->organization_id === $organization->id : null,
            'live' => $event->started_at !== null,
        ];
    }

    /** @return array<string, mixed> */
    private function result(Event $event, Organization $organization): array
    {
        $board = $event->gameBoard;
        $isHome = $event->organization_id === $organization->id;
        $ours = $isHome ? $board->home_score : $board->away_score;
        $theirs = $isHome ? $board->away_score : $board->home_score;

        return [
            'id' => (string) $event->id,
            'title' => $event->title,
            'sport' => $event->sport,
            'finalizedAt' => $board->finalized_at?->toIso8601String(),
            'opponent' => ($isHome ? $event->opponentOrganization : $event->organization)?->name,
            'score' => ['ours' => $ours, 'theirs' => $theirs],
            'outcome' => $ours === $theirs ? 'DRAW' : ($ours > $theirs ? 'WIN' : 'LOSS'),
        ];
    }

    /**
     * The latest roster changes, results and announcements, newest first.
     *
     * @param  Collection<int, OrganizationRosterEntry>  $entries
     * @param  Collection<int, Event>  $results
     * @return list<array{kind: string, at: string, text: string, href: string|null}>
     */
    private function activity(Organization $organization, Collection $entries, Collection $results): array
    {
        $items = collect();

        foreach ($entries as $entry) {
            $athlete = $entry->athleteProfile;
            if (! $athlete) {
                continue;
            }
            $name = $athlete->first_name.' '.($athlete->isMinor() ? mb_substr($athlete->last_name, 0, 1).'.' : $athlete->last_name);
            $fromFamily = ($entry->initiated_by ?? RosterInitiator::Organization) === RosterInitiator::Guardian;
            $item = match ($entry->status) {
                RosterStatus::Confirmed => ['JOINED', $entry->responded_at ?? $entry->created_at, "{$name} joined the roster"],
                RosterStatus::Pending => $fromFamily
                    ? ['REQUESTED', $entry->created_at, "{$name}'s family asked to join"]
                    : ['INVITED', $entry->created_at, "Invitation sent to {$name}"],
                RosterStatus::Declined => $fromFamily
                    ? ['DECLINED', $entry->responded_at ?? $entry->updated_at, "{$name}'s request was declined"]
                    : ['DECLINED', $entry->responded_at ?? $entry->updated_at, "{$name} declined the invitation"],
                default => null,
            };
            if ($item) {
                $items->push(['kind' => $item[0], 'at' => $item[1], 'text' => $item[2], 'href' => $athlete->isPublished() ? "/athletes/{$athlete->slug}" : null]);
            }
        }

        foreach ($results as $event) {
            $result = $this->result($event, $organization);
            $verb = ['WIN' => 'Beat', 'LOSS' => 'Lost to', 'DRAW' => 'Drew with'][$result['outcome']];
            $items->push([
                'kind' => 'RESULT',
                'at' => $event->gameBoard->finalized_at,
                'text' => "{$verb} {$result['opponent']} {$result['score']['ours']}–{$result['score']['theirs']}",
                'href' => "/matches/{$event->id}",
            ]);
        }

        OrganizationAnnouncement::query()->where('organization_id', $organization->id)->latest('id')->limit(3)->get()
            ->each(fn (OrganizationAnnouncement $announcement) => $items->push([
                'kind' => 'ANNOUNCEMENT',
                'at' => $announcement->created_at,
                'text' => 'Announcement: '.mb_strimwidth($announcement->body, 0, 80, '…'),
                'href' => "/orgs/{$organization->slug}",
            ]));

        return $items
            ->filter(fn (array $item): bool => $item['at'] !== null)
            ->sortByDesc(fn (array $item): int => Carbon::parse($item['at'])->getTimestamp())
            ->take(self::ACTIVITY)
            ->map(fn (array $item): array => [...$item, 'at' => Carbon::parse($item['at'])->toIso8601String()])
            ->values()
            ->all();
    }
}
