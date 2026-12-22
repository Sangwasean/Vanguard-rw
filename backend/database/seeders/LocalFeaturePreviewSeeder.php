<?php

namespace Database\Seeders;

use App\Enums\CompetitionFormat;
use App\Enums\Role;
use App\Models\AthleteProfile;
use App\Models\Competition;
use App\Models\CompetitionSeason;
use App\Models\Event;
use App\Models\EventGameBoard;
use App\Models\Organization;
use App\Models\PlayerEvaluation;
use App\Models\PlayerHighlight;
use App\Models\ScoutingReport;
use App\Models\User;
use App\Services\Competitions\CompetitionSchedule;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use RuntimeException;

class LocalFeaturePreviewSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment('local')) {
            throw new RuntimeException('The feature preview seeder is for the local environment.');
        }

        $password = getenv('VANGUARD_PREVIEW_PASSWORD');
        if (! $password || strlen($password) < 16) {
            throw new RuntimeException('Set VANGUARD_PREVIEW_PASSWORD to at least 16 characters.');
        }

        DB::transaction(function () use ($password): void {
            $league = Competition::where('slug', 'local-qa-cup')->first();
            if ($league) {
                return;
            }
            if (User::where('email', 'scout@vanguard-preview.test')->exists()) {
                throw new RuntimeException('Preview scout email is already in use.');
            }

            $scout = User::factory()->approvedScout()->create([
                'first_name' => 'QA', 'last_name' => 'Scout', 'email' => 'scout@vanguard-preview.test', 'password' => Hash::make($password),
            ]);
            $official = User::factory()->withRole(Role::OrgAdmin)->create();
            $coach = User::factory()->coach()->create(['first_name' => 'QA', 'last_name' => 'Coach']);
            $host = Organization::factory()->federation()->verified()->administeredBy($official)->create(['name' => '[QA] Kigali Football Federation']);
            $home = Organization::factory()->verified()->create(['name' => '[QA] Sunrise Academy']);
            $away = Organization::factory()->verified()->create(['name' => '[QA] Hillside Club']);
            $league = Competition::factory()->for($host, 'organization')->create([
                'name' => '[QA] Kigali Cup', 'slug' => 'local-qa-cup', 'sport' => 'SOCCER', 'format' => CompetitionFormat::Cup, 'age_group' => 'Senior',
            ]);
            $season = CompetitionSeason::factory()->for($league)->create(['name' => 'Local preview']);
            $season->teams()->attach([$home->id, $away->id]);
            $season->forceFill(['schedule' => app(CompetitionSchedule::class)->generate([$home->id, $away->id], true)])->save();
            $athlete = AthleteProfile::factory()->aged(19)->playing('SOCCER', 'GK')->create([
                'first_name' => 'QA', 'last_name' => 'Ntwari', 'slug' => 'local-qa-ntwari',
            ]);
            $event = Event::factory()->for($home, 'organization')->for($official, 'organizer')->create([
                'title' => '[QA] Sunrise vs Hillside', 'type' => 'MATCH', 'sport' => 'SOCCER',
                'visibility' => 'PUBLIC', 'published_at' => now()->subDays(2), 'starts_at' => now()->subDay(),
                'ends_at' => now()->subDay()->addHours(2), 'started_at' => now()->subDay(), 'opponent_organization_id' => $away->id,
            ]);
            $event->competitionSeason()->associate($season)->save();
            $event->lineupEntries()->create(['athlete_profile_id' => $athlete->id, 'organization_id' => $home->id, 'jersey_number' => 1]);
            $play = (string) Str::uuid();
            EventGameBoard::openFor($event)->update([
                'status' => EventGameBoard::STATUS_FINAL, 'finalized_at' => now()->subDay()->addHours(2),
                'home_score' => 2, 'away_score' => 1,
                'player_stats' => [$athlete->id => ['saves' => 4, 'keeper_goals_allowed' => 1]],
                'action_log' => [['id' => $play, 'action' => 'SAVE', 'side' => 'home', 'athleteId' => (string) $athlete->id, 'period' => 2, 'secondsRemaining' => 120]],
            ]);
            PlayerHighlight::factory()->for($athlete, 'athleteProfile')->create([
                'event_id' => $event->id, 'added_by_id' => $athlete->owner_id,
                'category' => 'VERIFIED', 'sport' => 'SOCCER', 'position' => 'GK', 'action_id' => $play,
                'title' => '[QA] Late save', 'description' => 'Synthetic play. The public video is a placeholder for playback testing.',
                'provider' => PlayerHighlight::YOUTUBE, 'video_id' => 'aqz-KE-bpKQ', 'start_seconds' => 12, 'status' => 'PUBLISHED',
            ]);
            PlayerEvaluation::factory()->for($athlete, 'athleteProfile')->sharedWithScouts()->create([
                'author_id' => $coach->id, 'organization_id' => $home->id, 'sport' => 'SOCCER', 'position' => 'GK',
            ]);
            ScoutingReport::factory()->for($athlete, 'athleteProfile')->create([
                'user_id' => $scout->id, 'position' => 'GK', 'summary' => '[QA] Quick reaction to a late shot.',
            ]);
            $season->forceFill(['awards' => [['label' => '[QA] Golden Glove', 'athleteId' => $athlete->id]]])->save();
        });
    }
}
