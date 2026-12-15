<?php

namespace App\Services\Rankings;

use App\Models\AthleteStatLine;
use App\Models\EventGameBoard;
use Illuminate\Support\Carbon;

/** Rebuild basketball season totals from finalized game boards. */
class BasketballGameRankingSync
{
    public function sync(?int $recordedById = null): void
    {
        $totals = [];

        EventGameBoard::query()
            ->where('status', 'FINAL')
            ->with(['event.lineupEntries.organization'])
            ->get()
            ->each(function (EventGameBoard $board) use (&$totals): void {
                $event = $board->event;
                if (! $event || $event->type !== 'MATCH' || $event->sport !== 'BASKETBALL' || ! $event->started_at) {
                    return;
                }

                $season = (string) Carbon::parse($event->starts_at ?? $event->started_at)->timezone('Africa/Kigali')->year;
                $gameStats = $board->player_stats ?? [];
                foreach ($event->lineupEntries as $entry) {
                    $athleteId = (int) $entry->athlete_profile_id;
                    $key = "{$athleteId}|{$season}";
                    $playerStats = $gameStats[(string) $athleteId] ?? [];
                    $totals[$key] ??= [
                        'athlete_profile_id' => $athleteId,
                        'sport' => 'BASKETBALL',
                        'season' => $season,
                        'games' => 0,
                        'points' => 0,
                        'rebounds' => 0,
                        'assists' => 0,
                        'organization_id' => $entry->organization_id,
                    ];
                    $totals[$key]['games']++;
                    foreach (['points', 'rebounds', 'assists'] as $metric) {
                        $totals[$key][$metric] += (int) ($playerStats[$metric] ?? 0);
                    }
                    $totals[$key]['organization_id'] = $entry->organization_id;
                }
            });

        foreach ($totals as $total) {
            $metrics = [
                'games' => $total['games'],
                'points' => $total['points'],
                'rebounds' => $total['rebounds'],
                'assists' => $total['assists'],
            ];
            $line = AthleteStatLine::query()->firstOrNew([
                'athlete_profile_id' => $total['athlete_profile_id'],
                'sport' => 'BASKETBALL',
                'season' => $total['season'],
                'source' => AthleteStatLine::SOURCE_GAME,
            ]);
            $line->forceFill([
                'athlete_profile_id' => $total['athlete_profile_id'],
                'sport' => 'BASKETBALL',
                'season' => $total['season'],
                'metrics' => $metrics,
                'rating' => SportStatistics::rating('BASKETBALL', $metrics),
                'qualified' => SportStatistics::isQualified('BASKETBALL', $metrics),
                'source' => AthleteStatLine::SOURCE_GAME,
                'recorded_by_id' => $recordedById ?? $line->recorded_by_id,
                'organization_id' => $total['organization_id'],
            ])->save();
        }
    }
}
