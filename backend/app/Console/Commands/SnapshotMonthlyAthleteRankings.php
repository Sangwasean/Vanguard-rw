<?php

namespace App\Console\Commands;

use App\Models\AthleteProfile;
use App\Models\AthleteStatLine;
use App\Services\Rankings\RankingService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class SnapshotMonthlyAthleteRankings extends Command
{
    protected $signature = 'rankings:snapshot-month';

    protected $description = 'Record the current month’s national and district rankings';

    public function handle(RankingService $rankings): int
    {
        $season = RankingService::currentSeason();
        $month = now(AthleteProfile::TIMEZONE)->startOfMonth()->toDateString();
        $sports = AthleteStatLine::query()->where('season', $season)->distinct()->pluck('sport');
        DB::transaction(function () use ($sports, $season, $month, $rankings): void {
            DB::table('monthly_athlete_rankings')->where('month', $month)->delete();
            foreach ($sports as $sport) {
                foreach ($rankings->rankedGroups($sport, $season) as $group) {
                    $districts = [];
                    $rows = [];
                    foreach ($group['entries'] as $entry) {
                        $line = $entry['line'];
                        $district = $line->athleteProfile->district;
                        $districtRank = null;
                        if (filled($district)) {
                            $previous = $districts[$district] ?? ['count' => 0, 'rating' => null, 'rank' => null];
                            $count = $previous['count'] + 1;
                            $districtRank = $previous['rating'] === $line->rating ? $previous['rank'] : $count;
                            $districts[$district] = ['count' => $count, 'rating' => $line->rating, 'rank' => $districtRank];
                        }
                        $rows[] = [
                            'athlete_profile_id' => $line->athlete_profile_id, 'sport' => $sport, 'month' => $month,
                            'national_rank' => $entry['rank'], 'district_rank' => $districtRank, 'rating' => $line->rating,
                        ];
                    }
                    foreach (array_chunk($rows, 200) as $chunk) {
                        DB::table('monthly_athlete_rankings')->insert($chunk);
                    }
                }
            }
        });

        return self::SUCCESS;
    }
}
