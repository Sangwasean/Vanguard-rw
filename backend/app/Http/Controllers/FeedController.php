<?php

namespace App\Http\Controllers;

use App\Http\Resources\FeedItemResource;
use App\Models\Event;
use App\Models\OrganizationAnnouncement;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class FeedController extends Controller
{
    private const PER_PAGE = 20;

    /**
     * Newest first: club announcements and newly published public events.
     *
     * Users who follow clubs see announcements from those clubs only; everyone else sees every club's announcements.
     * New events are always platform-wide. Athletes never appear on the feed, so it carries no information about children.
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

        $page = DB::query()
            ->fromSub($announcements->unionAll($events), 'feed_items')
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

        $page->setCollection($rows->map(fn (object $row): array => [
            'kind' => $row->kind,
            'occurredAt' => Carbon::parse($row->occurred_at),
            'model' => $row->kind === 'EVENT'
                ? $eventModels->get($row->item_id)
                : $announcementModels->get($row->item_id),
        ])->filter(fn (array $item): bool => $item['model'] !== null)->values());

        return FeedItemResource::collection($page);
    }
}
