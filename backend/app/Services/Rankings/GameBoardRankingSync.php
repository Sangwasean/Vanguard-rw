<?php

namespace App\Services\Rankings;

use App\Models\AthleteProfile;
use App\Models\AthleteStatLine;
use App\Models\Event;
use App\Models\EventGameBoard;
use App\Services\GameBoards\GameBoardRules;
use App\Services\GameBoards\Rotation;
use Illuminate\Support\Carbon;

/**
 * Rebuilds season totals from finalized game boards. Each player in a match lineup gets one appearance plus the
 * ranking statistics they recorded, summed per sport and season (the Kigali calendar year the match started in).
 * Lines are stored with the GAME source, next to any lines a registrar entered by hand.
 */
class GameBoardRankingSync
{
    /**
     * Refreshes the season totals of the players in one finished match, in that match's sport.
     */
    public function syncPlayers(Event $event, ?int $recordedById = null): void
    {
        $athleteIds = $event->lineupEntries()->pluck('athlete_profile_id')->map(fn ($id): int => (int) $id)->unique()->values()->all();

        if ($athleteIds !== []) {
            $this->sync([$event->sport], $recordedById, $athleteIds);
        }
    }

    /**
     * @param  list<string>|null  $sports  only these sports, or every game-board sport
     * @param  list<int>|null  $athleteIds  only these athletes, or everyone who played
     */
    public function sync(?array $sports = null, ?int $recordedById = null, ?array $athleteIds = null): void
    {
        $sports ??= GameBoardRules::sports();
        $totals = [];

        EventGameBoard::query()
            ->final()
            ->whereHas('event', fn ($query) => $query->where('type', 'MATCH')->whereIn('sport', $sports)->whereNotNull('started_at')
                ->when($athleteIds !== null, fn ($matches) => $matches->whereHas('lineupEntries', fn ($lineup) => $lineup->whereIn('athlete_profile_id', $athleteIds))))
            ->with(['event.lineupEntries'])
            ->lazyById(100)
            ->each(function (EventGameBoard $board) use (&$totals, $athleteIds): void {
                $event = $board->event;
                $rules = GameBoardRules::for($event->sport)['ranking'];
                $season = (string) Carbon::parse($event->starts_at ?? $event->started_at)->timezone(AthleteProfile::TIMEZONE)->year;
                $gameStats = $board->player_stats ?? [];

                foreach ($event->lineupEntries as $entry) {
                    if (! Rotation::played($board, (int) $entry->athlete_profile_id)) {
                        continue;
                    }
                    if ($athleteIds !== null && ! in_array((int) $entry->athlete_profile_id, $athleteIds, true)) {
                        continue;
                    }
                    $key = "{$entry->athlete_profile_id}|{$event->sport}|{$season}";
                    $totals[$key] ??= [
                        'athlete_profile_id' => (int) $entry->athlete_profile_id,
                        'sport' => $event->sport,
                        'season' => $season,
                        'metrics' => array_fill_keys([$rules['sample'], ...$rules['metrics']], 0),
                        'organization_id' => $entry->organization_id,
                    ];
                    $totals[$key]['metrics'][$rules['sample']]++;
                    foreach ($rules['metrics'] as $metric) {
                        $totals[$key]['metrics'][$metric] += (int) ($gameStats[(string) $entry->athlete_profile_id][$metric] ?? 0);
                    }
                    $totals[$key]['organization_id'] = $entry->organization_id;
                }
            });

        foreach ($totals as $total) {
            $identity = [
                'athlete_profile_id' => $total['athlete_profile_id'],
                'sport' => $total['sport'],
                'season' => $total['season'],
                'source' => AthleteStatLine::SOURCE_GAME,
            ];
            $line = AthleteStatLine::query()->where($identity)->first() ?? (new AthleteStatLine)->forceFill($identity);
            $line->forceFill([
                'metrics' => $total['metrics'],
                'rating' => SportStatistics::rating($total['sport'], $total['metrics']),
                'qualified' => SportStatistics::isQualified($total['sport'], $total['metrics']),
                // The registrar who ended the match that first created the line; later matches keep it.
                'recorded_by_id' => $line->recorded_by_id ?? $recordedById,
                'organization_id' => $total['organization_id'],
            ])->save();
        }
    }
}
