<?php

namespace App\Http\Controllers;

use App\Http\Resources\FeedItemResource;
use App\Models\AthleteMilestone;
use App\Models\Event;
use App\Models\EventGameBoard;
use App\Models\OrganizationAnnouncement;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class FeedController extends Controller
{
    private const PER_PAGE = 20;

    /**
     * Newest first: club announcements, public events, milestones and the results of finished public matches.
     *
     * Users who follow clubs see announcements from those clubs only; everyone else sees every club's announcements.
     * Events, match results and published milestones are platform-wide.
     */
    public function __invoke(Request $request): AnonymousResourceCollection
    {
        $request->validate(['page' => ['nullable', 'integer', 'min:1']]);

        $followedOrganizationIds = DB::table('organization_followers')
            ->where('user_id', $request->user()->id)
            ->pluck('organization_id');

        $announcements = DB::table('organization_announcements')
            ->when($followedOrganizationIds->isNotEmpty(), fn ($query) => $query->whereIn('organization_id', $followedOrganizationIds))
            ->selectRaw("'ANNOUNCEMENT' as kind, id as item_id, created_at as occurred_at");

        $events = Event::query()
            ->listed()
            ->toBase()
            ->selectRaw("'EVENT' as kind, id as item_id, published_at as occurred_at");

        $milestones = AthleteMilestone::query()->whereNotNull('published_at')
            ->whereHas('athleteProfile', fn ($query) => $query->published())
            ->toBase()->selectRaw("'MILESTONE' as kind, id as item_id, published_at as occurred_at");

        $matchResults = Event::query()
            ->publicMatches()
            ->join('event_game_boards', 'event_game_boards.event_id', '=', 'events.id')
            ->where('event_game_boards.status', EventGameBoard::STATUS_FINAL)
            ->whereNotNull('event_game_boards.finalized_at')
            ->toBase()
            ->selectRaw("'MATCH_RESULT' as kind, events.id as item_id, event_game_boards.finalized_at as occurred_at");

        $page = DB::query()
            ->fromSub($announcements->unionAll($events)->unionAll($milestones)->unionAll($matchResults), 'feed_items')
            ->orderByDesc('occurred_at')
            ->orderBy('kind')
            ->orderByDesc('item_id')
            ->paginate(self::PER_PAGE);

        $rows = collect($page->items());
        $announcementModels = OrganizationAnnouncement::query()
            ->with('organization')
            ->whereIn('id', $rows->where('kind', 'ANNOUNCEMENT')->pluck('item_id'))
            ->get()
            ->keyBy('id');
        $eventModels = Event::query()
            ->whereIn('id', $rows->where('kind', 'EVENT')->pluck('item_id'))
            ->get()
            ->keyBy('id');
        $matchModels = Event::query()
            ->with(['organization', 'opponentOrganization', 'gameBoard', 'lineupEntries.athlete'])
            ->whereIn('id', $rows->where('kind', 'MATCH_RESULT')->pluck('item_id'))
            ->get()
            ->keyBy('id');
        $milestoneModels = AthleteMilestone::query()->with('athleteProfile')
            ->withCount(['likes', 'comments'])
            ->withExists(['likes as liked_by_viewer' => fn ($query) => $query->whereKey($request->user()->id)])
            ->whereIn('id', $rows->where('kind', 'MILESTONE')->pluck('item_id'))
            ->get()->keyBy('id');

        $page->setCollection($rows->map(fn (object $row): array => [
            'kind' => $row->kind,
            'occurredAt' => Carbon::parse($row->occurred_at),
            'model' => match ($row->kind) {
                'EVENT' => $eventModels->get($row->item_id),
                'MATCH_RESULT' => $matchModels->get($row->item_id),
                'MILESTONE' => $milestoneModels->get($row->item_id),
                default => $announcementModels->get($row->item_id),
            },
        ])->filter(fn (array $item): bool => $item['model'] !== null)->values());

        return FeedItemResource::collection($page);
    }
}
