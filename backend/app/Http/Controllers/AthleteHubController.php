<?php

namespace App\Http\Controllers;

use App\Enums\RosterStatus;
use App\Models\AthleteProfile;
use App\Models\AthleteStatLine;
use App\Models\Event;
use App\Models\EventLineupEntry;
use App\Models\OrganizationAnnouncement;
use App\Models\OrganizationRosterEntry;
use App\Services\GameBoards\GameBoardRules;
use App\Services\GameBoards\Performance;
use App\Services\GameBoards\Rotation;
use App\Services\Rankings\RankingService;
use App\Services\Rankings\SportStatistics;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Gate;

/**
 * Everything a family follows for one of their athletes, on one page: the clubs they belong to (with training times
 * and contacts), what is coming up, club news, recent games and where they stand in this season's rankings.
 */
class AthleteHubController extends Controller
{
    private const UPCOMING_LIMIT = 10;

    private const NEWS_LIMIT = 6;

    private const GAMES_LIMIT = 6;

    public function __invoke(AthleteProfile $athlete, RankingService $rankings): JsonResponse
    {
        Gate::authorize('update', $athlete);
        $athlete->load('sports');

        $memberships = OrganizationRosterEntry::query()
            ->where('athlete_profile_id', $athlete->id)
            ->whereIn('status', [RosterStatus::Confirmed, RosterStatus::Pending])
            ->with('organization')
            ->latest('updated_at')
            ->get();
        $clubIds = $memberships->where('status', RosterStatus::Confirmed)->pluck('organization_id')->all();

        return response()->json(['data' => [
            'athlete' => [
                'slug' => $athlete->slug,
                'firstName' => $athlete->first_name,
                'lastName' => $athlete->last_name,
                'age' => $athlete->age(),
                'ageGroup' => RankingService::ageGroupFor($athlete->age()),
                'gender' => $athlete->gender,
                'published' => $athlete->isPublished(),
                'sports' => $athlete->sports->pluck('sport')->values(),
            ],
            'clubs' => $memberships->map(fn (OrganizationRosterEntry $entry): array => $this->club($entry))->values(),
            'upcoming' => $this->upcoming($athlete, $clubIds),
            'news' => $this->news($clubIds),
            'games' => $this->games($athlete),
            'rankings' => $this->rankings($athlete, $rankings),
        ]])->header('Cache-Control', 'private, no-store');
    }

    /** @return array<string, mixed> */
    private function club(OrganizationRosterEntry $entry): array
    {
        $organization = $entry->organization;
        $confirmed = $entry->status === RosterStatus::Confirmed;

        return [
            'slug' => $organization->slug,
            'name' => $organization->name,
            'type' => $organization->type,
            'district' => $organization->district,
            'province' => $organization->province,
            'verified' => $organization->verified_at !== null,
            'sports' => $organization->sports ?? [],
            'status' => $entry->status->value,
            // A pending request the family sent, or an invitation from the club waiting for the family.
            'awaiting' => $confirmed ? null : ($entry->isGuardianRequest() ? 'CLUB' : 'FAMILY'),
            'since' => ($confirmed ? ($entry->responded_at ?? $entry->created_at) : $entry->created_at)?->toIso8601String(),
            // Training times and contacts are for members only.
            'schedule' => $confirmed ? $organization->schedule : null,
            'facilities' => $confirmed ? $organization->facilities : null,
            'contactEmail' => $confirmed ? $organization->contact_email : null,
        ];
    }

    /**
     * Matches the athlete is named in, events they are registered for, and their clubs' public events in the sports
     * they play.
     *
     * @param  list<int>  $clubIds
     * @return Collection<int, array<string, mixed>>
     */
    private function upcoming(AthleteProfile $athlete, array $clubIds): Collection
    {
        $notOver = fn (Builder $query) => $query->whereNotNull('published_at')->whereNull('cancelled_at')
            ->where('ends_at', '>=', now())
            ->where(fn (Builder $open) => $open->whereDoesntHave('gameBoard', fn (Builder $board) => $board->final()));

        $events = Event::query()
            ->where($notOver)
            ->where(fn (Builder $query) => $query
                ->whereHas('lineupEntries', fn (Builder $lineup) => $lineup->where('athlete_profile_id', $athlete->id))
                ->orWhereHas('registrations', fn (Builder $registrations) => $registrations->where('athlete_profile_id', $athlete->id))
                ->orWhere(fn (Builder $club) => $club->where('visibility', 'PUBLIC')->whereIn('sport', $athlete->sports->pluck('sport'))->where(fn (Builder $host) => $host
                    ->whereIn('organization_id', $clubIds)
                    ->orWhereIn('opponent_organization_id', $clubIds))))
            ->with(['organization', 'opponentOrganization', 'gameBoard'])
            ->withExists([
                'lineupEntries as in_lineup' => fn (Builder $lineup) => $lineup->where('athlete_profile_id', $athlete->id),
                'registrations as registered' => fn (Builder $registrations) => $registrations->where('athlete_profile_id', $athlete->id),
            ])
            ->orderBy('starts_at')
            ->limit(self::UPCOMING_LIMIT)
            ->get();

        return $events->map(fn (Event $event): array => [
            'id' => (string) $event->id,
            'title' => $event->title,
            'type' => $event->type,
            'sport' => $event->sport,
            'startsAt' => $event->starts_at?->toIso8601String(),
            'endsAt' => $event->ends_at?->toIso8601String(),
            'venue' => $event->venue_name,
            'district' => $event->district,
            'host' => $event->organization?->name ?? $event->host_name,
            'opponent' => $event->opponentOrganization?->name,
            'live' => $event->type === 'MATCH' && $event->started_at !== null,
            'inLineup' => (bool) $event->in_lineup,
            'registered' => (bool) $event->registered,
            'hasMatchCentre' => $event->isPublicMatch(),
        ])->values();
    }

    /**
     * @param  list<int>  $clubIds
     * @return Collection<int, array<string, mixed>>
     */
    private function news(array $clubIds): Collection
    {
        return OrganizationAnnouncement::query()
            ->whereIn('organization_id', $clubIds)
            ->with('organization')
            ->latest()
            ->limit(self::NEWS_LIMIT)
            ->get()
            ->map(fn (OrganizationAnnouncement $announcement): array => [
                'id' => (string) $announcement->id,
                'body' => $announcement->body,
                'postedAt' => $announcement->created_at?->toIso8601String(),
                'club' => ['slug' => $announcement->organization->slug, 'name' => $announcement->organization->name],
            ])->values();
    }

    /**
     * The athlete's latest finished matches, with their own headline numbers.
     *
     * @return Collection<int, array<string, mixed>>
     */
    private function games(AthleteProfile $athlete): Collection
    {
        return EventLineupEntry::query()
            ->where('athlete_profile_id', $athlete->id)
            ->whereHas('event', fn (Builder $query) => $query->whereIn('sport', GameBoardRules::sports())->whereHas('gameBoard', fn (Builder $board) => $board->final()))
            ->with(['organization', 'event.organization', 'event.opponentOrganization', 'event.gameBoard'])
            ->get()
            ->filter(fn (EventLineupEntry $entry): bool => Rotation::played($entry->event->gameBoard, (int) $entry->athlete_profile_id))
            ->sortByDesc(fn (EventLineupEntry $entry): int => $entry->event->starts_at?->getTimestamp() ?? 0)
            ->take(self::GAMES_LIMIT)
            ->map(function (EventLineupEntry $entry): array {
                $event = $entry->event;
                $board = $event->gameBoard;
                $isHome = $entry->organization_id === $event->organization_id;
                $teamScore = (int) ($isHome ? $board->home_score : $board->away_score);
                $opponentScore = (int) ($isHome ? $board->away_score : $board->home_score);
                $stats = Performance::calculate($event->sport, $board, (int) $entry->athlete_profile_id)['stats'];

                return [
                    'eventId' => (string) $event->id,
                    'title' => $event->title,
                    'sport' => $event->sport,
                    'playedAt' => $event->starts_at?->toIso8601String(),
                    'team' => $entry->organization?->name,
                    'opponent' => $isHome ? $event->opponentOrganization?->name : $event->organization?->name,
                    'teamScore' => $teamScore,
                    'opponentScore' => $opponentScore,
                    'result' => $teamScore === $opponentScore ? 'DRAW' : ($teamScore > $opponentScore ? 'WIN' : 'LOSS'),
                    'scoring' => GameBoardRules::for($event->sport)['scoring'],
                    'hasMatchCentre' => $event->isPublicMatch(),
                    'stats' => collect(GameBoardRules::for($event->sport)['stats'])
                        ->map(fn (array $stat): array => ['label' => $stat['label'], 'short' => $stat['short'], 'value' => $stats[$stat['key']] ?? 0])
                        ->filter(fn (array $stat): bool => $stat['value'] > 0)
                        ->take(4)
                        ->values(),
                ];
            })
            ->values();
    }

    /**
     * This season, per sport the athlete plays: matches counted so far, how many are needed, and the rank once
     * they qualify.
     *
     * @return Collection<int, array<string, mixed>>
     */
    private function rankings(AthleteProfile $athlete, RankingService $rankings): Collection
    {
        $season = RankingService::currentSeason();
        $lines = AthleteStatLine::query()
            ->where('athlete_profile_id', $athlete->id)
            ->where('season', $season)
            ->countsForRankings()
            ->get()
            ->keyBy('sport');

        return $athlete->sports->pluck('sport')->merge($lines->keys())->unique()
            ->filter(fn (string $sport): bool => array_key_exists($sport, SportStatistics::definitions()))
            ->map(function (string $sport) use ($athlete, $lines, $rankings, $season): array {
                $definition = SportStatistics::for($sport);
                $line = $lines->get($sport);

                return [
                    'sport' => $sport,
                    'season' => $season,
                    'fromGameBoards' => GameBoardRules::supports($sport),
                    'sampleLabel' => $definition['sampleKey'],
                    'played' => (int) ($line?->metrics[$definition['sampleKey']] ?? 0),
                    'needed' => $definition['minSample'],
                    'ratingLabel' => $definition['ratingLabel'],
                    'rank' => $line ? $rankings->summaryFor($athlete, $line) : null,
                ];
            })
            ->values();
    }
}
