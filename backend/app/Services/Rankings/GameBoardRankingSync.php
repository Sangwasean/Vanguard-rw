<?php

namespace App\Services\Rankings;

use App\Models\AthleteProfile;
use App\Models\AthleteStatLine;
use App\Models\EventGameBoard;
use App\Services\GameBoards\GameBoardRules;
use Illuminate\Support\Carbon;

/**
 * Rebuilds season totals from finalized game boards. Each player in a match lineup gets one appearance plus the
 * ranking statistics they recorded, summed per sport and season (the Kigali calendar year the match started in).
 * Lines are stored with the GAME source, next to any lines a registrar entered by hand.
 */
class GameBoardRankingSync
{
    /**
     * @param  list<string>|null  $sports  only these sports, or every game-board sport
     */
    public function sync(?array $sports = null, ?int $recordedById = null): void
    {
        $sports ??= GameBoardRules::sports();
        $totals = [];

        EventGameBoard::query()
            ->final()
            ->whereHas('event', fn ($query) => $query->where('type', 'MATCH')->whereIn('sport', $sports)->whereNotNull('started_at'))
            ->with(['event.lineupEntries'])
            ->lazyById(100)
            ->each(function (EventGameBoard $board) use (&$totals): void {
                $event = $board->event;
                $rules = GameBoardRules::for($event->sport)['ranking'];
                $season = (string) Carbon::parse($event->starts_at ?? $event->started_at)->timezone(AthleteProfile::TIMEZONE)->year;
                $gameStats = $board->player_stats ?? [];

                foreach ($event->lineupEntries as $entry) {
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
                'recorded_by_id' => $recordedById ?? $line->recorded_by_id,
                'organization_id' => $total['organization_id'],
            ])->save();
        }
    }
}
