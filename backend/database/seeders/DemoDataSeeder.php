<?php

namespace Database\Seeders;

use App\Enums\Role;
use App\Enums\RosterInitiator;
use App\Enums\RosterStatus;
use App\Enums\ScoutApplicationStatus;
use App\Models\AthleteProfile;
use App\Models\AthleteStatLine;
use App\Models\Event;
use App\Models\Organization;
use App\Models\OrganizationRosterEntry;
use App\Models\ScoutApplication;
use App\Models\User;
use App\Services\Athletes\AthleteProfileService;
use App\Services\Events\EventRegistrationService;
use App\Services\Rankings\RankingService;
use App\Services\Rankings\SportStatistics;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use RuntimeException;

/**
 * Local demo accounts and data so every role can be tried end to end. Never runs outside APP_ENV=local.
 *
 * Every demo account uses the password in DEMO_PASSWORD. The people are fictional.
 */
class DemoDataSeeder extends Seeder
{
    use WithoutModelEvents;

    public const DEMO_PASSWORD = 'Vanguard#2026';

    public function __construct(
        private readonly AthleteProfileService $athleteProfileService,
        private readonly EventRegistrationService $eventRegistrationService,
    ) {}

    public function run(): void
    {
        if (! app()->environment('local')) {
            throw new RuntimeException('Demo data can only be seeded when APP_ENV=local.');
        }

        if (User::where('email', 'admin@vanguard.test')->exists()) {
            $this->command?->warn('Demo data already exists. Run `php artisan migrate:fresh --seed` to start over.');

            return;
        }

        $admin = $this->user('admin@vanguard.test', 'Aline', 'Mukamana', Role::SuperAdmin);
        $guardian = $this->user('guardian@vanguard.test', 'Marie', 'Uwase', Role::Guardian);
        $secondGuardian = $this->user('guardian2@vanguard.test', 'Jean', 'Habimana', Role::Guardian);
        $scout = $this->user('scout@vanguard.test', 'Patrick', 'Nkurunziza', Role::Scout);
        $pendingScout = $this->user('pending.scout@vanguard.test', 'Eric', 'Mugabo', Role::Scout);
        $clubAdmin = $this->user('club@vanguard.test', 'Claudine', 'Mutesi', Role::OrgAdmin);
        $organizer = $this->user('organizer@vanguard.test', 'Eric', 'Ndayisaba', Role::EventOrganizer);
        $organizer->organizerProfile()->create([
            'organisation' => 'Lake Kivu Youth Sports Association',
            'bio' => 'We run open tryouts, holiday camps and youth tournaments across Rwanda, working with district sports offices and local academies.',
            'sports' => ['SOCCER', 'BASKETBALL', 'VOLLEYBALL'],
            'districts' => ['Gasabo', 'Kicukiro', 'Rwamagana'],
        ]);
        $adultAthlete = $this->user('athlete@vanguard.test', 'Olivier', 'Habimana', Role::Athlete);
        $registrar = $this->user('registrar@vanguard.test', 'Alice', 'Uwimana', Role::Registrar);
        $coach = $this->user('coach@vanguard.test', 'Didier', 'Nshimiyimana', Role::Coach);
        $this->user('newcoach@vanguard.test', 'Samuel', 'Kayitare', Role::Coach);
        $this->user('newuser@vanguard.test', 'Grace', 'Iradukunda', null, onboarded: false);

        $this->scoutApplication($scout, 'Remera Football Academy', ScoutApplicationStatus::Approved, $admin);
        $this->scoutApplication($pendingScout, 'Huye Basketball Club', ScoutApplicationStatus::Pending);
        $scout->scoutApplication->update([
            'scout_role' => 'SCOUT',
            'bio' => 'Talent scout for Remera Football Academy since 2019. I look for U14 to U18 players who read the game well, and I always speak to parents before any trial.',
            'sports' => ['SOCCER', 'BASKETBALL'],
            'districts' => ['Gasabo', 'Kicukiro', 'Nyarugenge', 'Huye'],
        ]);

        $divine = $this->athlete($guardian, 'Divine', 'Uwase', 15, 'FEMALE', 'Gasabo', 'Gisozi', [
            ['sport' => 'SOCCER', 'isPrimary' => true, 'position' => 'LW', 'dominantSide' => 'LEFT', 'yearsPlaying' => 5, 'style' => null],
        ], 'Quick left winger who loves to take on defenders.', [
            ['title' => 'Top scorer, Gasabo U16 league', 'sport' => 'SOCCER', 'achievedOn' => '2026-06-14', 'source' => 'Gasabo district sports office'],
        ]);
        $divine->forceFill(['verified_at' => now()])->save();

        $kevin = $this->athlete($guardian, 'Kevin', 'Uwase', 13, 'MALE', 'Gasabo', 'Kimironko', [
            ['sport' => 'BASKETBALL', 'isPrimary' => true, 'position' => 'PG', 'dominantSide' => null, 'yearsPlaying' => 3, 'style' => null],
            ['sport' => 'SWIMMING', 'isPrimary' => false, 'position' => null, 'dominantSide' => null, 'yearsPlaying' => 2, 'style' => 'FREESTYLE'],
        ], 'Point guard with good vision. Also swims freestyle.');

        $this->athlete($secondGuardian, 'Sandrine', 'Habimana', 17, 'FEMALE', 'Kicukiro', 'Kicukiro', [
            ['sport' => 'VOLLEYBALL', 'isPrimary' => true, 'position' => 'SETTER', 'dominantSide' => null, 'yearsPlaying' => 6, 'style' => null],
        ], 'Setter for her school team, two-time district champion.');

        $this->athlete($adultAthlete, 'Olivier', 'Habimana', 19, 'MALE', 'Kicukiro', 'Niboye', [
            ['sport' => 'SOCCER', 'isPrimary' => true, 'position' => 'ST', 'dominantSide' => 'RIGHT', 'yearsPlaying' => 9, 'style' => null],
        ], 'Strong centre forward looking for an academy trial.');

        $club = new Organization([
            'name' => 'Remera Football Academy',
            'type' => 'ACADEMY',
            'sports' => ['SOCCER'],
            'province' => 'City of Kigali',
            'district' => 'Gasabo',
            'sector' => 'Remera',
            'founded' => 2014,
            'description' => 'Youth football academy developing players aged 12 to 18 in Gasabo.',
            'age_groups' => ['U14', 'U16', 'U18'],
            'schedule' => 'Mon, Wed, Fri 15:30 to 17:30',
            'facilities' => 'Full-size grass pitch, gym',
        ]);
        $club->forceFill(['slug' => 'remera-football-academy', 'verified_at' => now()])->save();
        $club->admins()->attach($clubAdmin);
        $club->registrars()->attach($registrar->id, ['appointed_by_id' => $clubAdmin->id]);
        $club->coaches()->attach($coach->id, ['appointed_by_id' => $clubAdmin->id, 'title' => 'Head coach, U16 girls']);
        $coach->coachProfile()->create([
            'bio' => 'Former Rwanda Premier League midfielder. I coach the Remera U16 girls and focus on technique, game understanding and enjoying the sport.',
            'sports' => ['SOCCER'],
            'years_experience' => 8,
            'qualifications' => 'CAF C licence, FERWAFA youth coaching certificate',
        ]);
        $club->followers()->attach($guardian);
        $club->announcements()->create(['body' => 'Open tryouts for U16 players are coming up. Register through the events page.']);

        $roster = new OrganizationRosterEntry(['organization_id' => $club->id, 'athlete_profile_id' => $divine->id]);
        $roster->forceFill([
            'status' => RosterStatus::Confirmed,
            'initiated_by' => RosterInitiator::Organization,
            'invited_by_id' => $clubAdmin->id,
            'responded_at' => now(),
        ])->save();

        $tryout = $this->event($organizer, [
            'type' => 'TRYOUT', 'sport' => 'SOCCER', 'title' => 'Gasabo U16 open tryout',
            'host_name' => 'Remera Football Academy', 'district' => 'Gasabo', 'sector' => 'Remera',
            'venue_name' => 'Kimironko pitch', 'min_age' => 13, 'max_age' => 16, 'capacity' => 40,
        ], now()->addDays(10)->setTime(9, 0), organization: $club);

        $this->event($organizer, [
            'type' => 'TRAINING_CAMP', 'sport' => 'BASKETBALL', 'title' => 'Kigali holiday basketball camp',
            'host_name' => 'Lake Kivu Youth Sports Association', 'district' => 'Kicukiro', 'sector' => 'Kicukiro',
            'venue_name' => 'Kicukiro indoor court', 'min_age' => 12, 'max_age' => 18, 'capacity' => 25, 'fee_rwf' => 5000,
        ], now()->addDays(21)->setTime(8, 30));

        $this->event($organizer, [
            'type' => 'TOURNAMENT', 'sport' => 'VOLLEYBALL', 'title' => 'Eastern volleyball youth cup',
            'host_name' => 'Lake Kivu Youth Sports Association', 'province' => 'Eastern Province', 'district' => 'Rwamagana',
            'sector' => 'Kigabiro', 'venue_name' => 'Rwamagana stadium', 'min_age' => 14, 'max_age' => 19, 'capacity' => 60,
        ], now()->addDays(35)->setTime(10, 0));

        $this->eventRegistrationService->register($guardian, $tryout, $divine);

        $divine->coachNotes()->create([
            'organization_id' => $club->id,
            'author_id' => $coach->id,
            'body' => 'Great pace on the left. This month we are working on her weaker right foot and tracking back after losing the ball.',
        ]);

        // Entered by the club's registrar; Jean (guardian2) still has to confirm it from his dashboard.
        $this->athleteProfileService->createForOrganization($registrar, $club, [
            'firstName' => 'Junior',
            'lastName' => 'Habimana',
            'dateOfBirth' => Carbon::today(AthleteProfile::TIMEZONE)->subYears(14)->subMonths(5)->toDateString(),
            'gender' => 'MALE',
            'location' => ['province' => 'City of Kigali', 'district' => 'Kicukiro', 'sector' => 'Niboye'],
            'bio' => 'Hard-working central midfielder in the academy U16 squad.',
            'sports' => [
                ['sport' => 'SOCCER', 'isPrimary' => true, 'position' => 'CM', 'dominantSide' => 'RIGHT', 'yearsPlaying' => 6, 'style' => null],
            ],
            'milestones' => [
                ['title' => 'Academy U16 player of the month', 'sport' => 'SOCCER', 'achievedOn' => '2026-09-30', 'source' => 'Remera Football Academy'],
            ],
        ], 'guardian2@vanguard.test');

        $this->seedStatistics($club);
        $this->seedRankingAthletes($club);

        $this->command?->info('Demo data seeded. Every account below uses the password '.self::DEMO_PASSWORD);
        $this->command?->table(['Email', 'Role'], [
            ['admin@vanguard.test', 'Platform admin'],
            ['guardian@vanguard.test', 'Parent (2 athletes, 1 verified, 1 event pass)'],
            ['guardian2@vanguard.test', 'Parent (1 athlete, 1 entered by the club waiting for confirmation)'],
            ['athlete@vanguard.test', 'Athlete aged 19 managing his own profile'],
            ['registrar@vanguard.test', 'Registrar (Remera Football Academy)'],
            ['coach@vanguard.test', 'Coach (Remera Football Academy, public profile, note on Divine)'],
            ['newcoach@vanguard.test', 'Coach not yet added to a club'],
            ['scout@vanguard.test', 'Scout (approved, with a public profile)'],
            ['pending.scout@vanguard.test', 'Scout (waiting for approval)'],
            ['club@vanguard.test', 'Club admin (Remera Football Academy)'],
            ['organizer@vanguard.test', 'Event organiser (3 events, public profile)'],
            ['newuser@vanguard.test', 'New account (not onboarded)'],
            ['families@vanguard.test', 'Parent owning 54 fictional ranked athletes (for rankings)'],
        ]);
    }

    /**
     * Season statistics so the rankings have data. Recorded by the club's registrar when one exists, else its admin.
     */
    private function seedStatistics(Organization $club): void
    {
        $recorder = $club->registrars()->first() ?? $club->admins()->first();
        $season = RankingService::currentSeason();
        $lines = [
            ['Divine', 'SOCCER', ['matches' => 12, 'goals' => 9, 'assists' => 5]],
            ['Olivier', 'SOCCER', ['matches' => 14, 'goals' => 11, 'assists' => 3]],
            ['Kevin', 'BASKETBALL', ['games' => 8, 'points' => 96, 'rebounds' => 30, 'assists' => 41]],
            ['Kevin', 'SWIMMING', ['races' => 4, 'best_50m_seconds' => 33.8]],
            ['Sandrine', 'VOLLEYBALL', ['matches' => 10, 'kills' => 64, 'blocks' => 12, 'aces' => 18]],
        ];

        foreach ($lines as [$firstName, $sport, $metrics]) {
            $athlete = AthleteProfile::where('first_name', $firstName)->firstOrFail();
            (new AthleteStatLine(['sport' => $sport, 'season' => $season, 'metrics' => $metrics]))->forceFill([
                'athlete_profile_id' => $athlete->id,
                'rating' => SportStatistics::rating($sport, $metrics),
                'qualified' => SportStatistics::isQualified($sport, $metrics),
                'recorded_by_id' => $recorder?->id,
                'organization_id' => $club->id,
            ])->save();
        }
    }

    /**
     * Fictional ranked athletes across sports, age groups, categories and clubs, so rankings, tabs, filters and
     * pagination have realistic data to show. Values come from a fixed seed, so every reseed looks the same.
     */
    private function seedRankingAthletes(Organization $club): void
    {
        mt_srand(2026);
        $families = $this->user('families@vanguard.test', 'Demo', 'Families', Role::Guardian);
        $season = RankingService::currentSeason();
        $recorder = $club->registrars()->first() ?? $club->admins()->first();

        $clubs = [$club];
        foreach ([['Huye Stars Academy', 'huye-stars-academy', 'Southern Province', 'Huye', 'Ngoma'], ['Rubavu Lakeside Club', 'rubavu-lakeside-club', 'Western Province', 'Rubavu', 'Gisenyi']] as [$name, $slug, $province, $district, $sector]) {
            $organization = new Organization([
                'name' => $name,
                'type' => 'ACADEMY',
                'sports' => ['SOCCER', 'BASKETBALL', 'NETBALL'],
                'province' => $province,
                'district' => $district,
                'sector' => $sector,
                'founded' => 2016,
                'description' => "Youth academy in {$district}.",
                'age_groups' => ['U14', 'U16', 'U18'],
                'schedule' => 'Tue, Thu, Sat',
                'facilities' => 'Pitch and court',
            ]);
            $organization->forceFill(['slug' => $slug, 'verified_at' => now()])->save();
            $clubs[] = $organization;
        }

        $places = [
            ['City of Kigali', 'Gasabo', 'Remera'], ['City of Kigali', 'Kicukiro', 'Niboye'], ['City of Kigali', 'Nyarugenge', 'Nyamirambo'],
            ['Southern Province', 'Huye', 'Ngoma'], ['Western Province', 'Rubavu', 'Gisenyi'], ['Northern Province', 'Musanze', 'Muhoza'],
            ['Eastern Province', 'Rwamagana', 'Kigabiro'],
        ];
        $girls = ['Ange', 'Belyse', 'Clarisse', 'Diane', 'Esther', 'Fiona', 'Gisele', 'Honorine', 'Ines', 'Josiane', 'Keza', 'Liliane', 'Mireille', 'Nadine', 'Odile', 'Pacifique', 'Queen', 'Rosine', 'Solange', 'Teta'];
        $boys = ['Alain', 'Bosco', 'Cedric', 'David', 'Emmanuel', 'Fabrice', 'Gilbert', 'Herve', 'Innocent', 'Jules', 'Kevin', 'Landry', 'Moise', 'Norbert', 'Olivier', 'Patrick', 'Remy', 'Samuel', 'Thierry', 'Yves'];
        $surnames = ['Mugisha', 'Uwimana', 'Niyonzima', 'Hakizimana', 'Mukamana', 'Ndayishimiye', 'Iradukunda', 'Nshimiyimana', 'Uwase', 'Bizimana', 'Ingabire', 'Habimana', 'Kayitesi', 'Mutoni', 'Nkurunziza'];
        $positions = ['SOCCER' => ['GK', 'CB', 'LB', 'RB', 'CM', 'CAM', 'LW', 'RW', 'ST'], 'BASKETBALL' => ['PG', 'SG', 'SF', 'PF', 'C'], 'NETBALL' => ['GS', 'GA', 'WA', 'C', 'WD', 'GD', 'GK']];
        $plan = [
            ['SOCCER', 'MALE', 15, 14], ['SOCCER', 'FEMALE', 15, 12], ['SOCCER', 'MALE', 13, 6], ['SOCCER', 'FEMALE', 17, 5],
            ['BASKETBALL', 'MALE', 16, 6], ['BASKETBALL', 'FEMALE', 14, 5], ['NETBALL', 'FEMALE', 15, 6],
        ];

        foreach ($plan as [$sport, $gender, $age, $count]) {
            foreach (range(1, $count) as $index) {
                $firstName = ($gender === 'FEMALE' ? $girls : $boys)[mt_rand(0, 19)];
                [$province, $district, $sector] = $places[mt_rand(0, count($places) - 1)];
                $position = $positions[$sport][mt_rand(0, count($positions[$sport]) - 1)];
                $athlete = $this->athleteProfileService->publish($families, [
                    'firstName' => $firstName,
                    'lastName' => $surnames[mt_rand(0, count($surnames) - 1)],
                    'dateOfBirth' => Carbon::today(AthleteProfile::TIMEZONE)->subYears($age)->subMonths(mt_rand(1, 10))->toDateString(),
                    'gender' => $gender,
                    'location' => ['province' => $province, 'district' => $district, 'sector' => $sector],
                    'bio' => null,
                    'sports' => [['sport' => $sport, 'isPrimary' => true, 'position' => $position, 'dominantSide' => $sport === 'SOCCER' ? (mt_rand(0, 3) === 0 ? 'LEFT' : 'RIGHT') : null, 'yearsPlaying' => mt_rand(2, 8), 'style' => null]],
                    'milestones' => [],
                    'guardianRelationship' => $age < 18 ? 'parent' : null,
                ]);
                if (mt_rand(0, 2) === 0) {
                    $athlete->forceFill(['verified_at' => now()])->save();
                }

                $metrics = $this->demoMetrics($sport, $position);
                $organization = $clubs[mt_rand(0, count($clubs) - 1)];
                (new AthleteStatLine(['sport' => $sport, 'season' => $season, 'metrics' => $metrics]))->forceFill([
                    'athlete_profile_id' => $athlete->id,
                    'rating' => SportStatistics::rating($sport, $metrics),
                    'qualified' => SportStatistics::isQualified($sport, $metrics),
                    'recorded_by_id' => $recorder?->id,
                    'organization_id' => $organization->id,
                ])->save();
            }
        }
    }

    /**
     * Plausible season statistics for a demo athlete.
     *
     * @return array<string, int>
     */
    private function demoMetrics(string $sport, string $position): array
    {
        return match ($sport) {
            'SOCCER' => (function () use ($position): array {
                $matches = mt_rand(6, 18);
                $attacker = in_array($position, ['ST', 'LW', 'RW', 'CAM'], true);

                return [
                    'matches' => $matches,
                    'goals' => $position === 'GK' ? 0 : mt_rand(0, $attacker ? $matches : intdiv($matches, 3)),
                    'assists' => $position === 'GK' ? 0 : mt_rand(0, intdiv($matches, 2)),
                    'clean_sheets' => $position === 'GK' ? mt_rand(1, intdiv($matches, 2)) : 0,
                ];
            })(),
            'BASKETBALL' => (function (): array {
                $games = mt_rand(5, 14);

                return ['games' => $games, 'points' => $games * mt_rand(4, 18), 'rebounds' => $games * mt_rand(1, 8), 'assists' => $games * mt_rand(0, 5)];
            })(),
            default => (function (): array {
                $matches = mt_rand(5, 12);
                $attempts = $matches * mt_rand(4, 12);

                return ['matches' => $matches, 'goals' => (int) round($attempts * mt_rand(45, 85) / 100), 'goal_attempts' => $attempts, 'intercepts' => mt_rand(0, $matches * 2)];
            })(),
        };
    }

    private function user(string $email, string $firstName, string $lastName, ?Role $role, bool $onboarded = true): User
    {
        $user = User::create([
            'email' => $email,
            'password' => self::DEMO_PASSWORD,
            'first_name' => $firstName,
            'last_name' => $lastName,
            'email_verified_at' => now(),
            'is_onboarded' => $onboarded,
        ]);
        $user->forceFill([
            'account_type' => $role,
            'onboarding_goal' => match ($role) {
                Role::Guardian => 'manage_athlete',
                Role::Scout => 'discover',
                Role::Athlete => 'my_profile',
                null => null,
                default => 'organize',
            },
        ])->save();

        return $user;
    }

    private function scoutApplication(User $scout, string $organisation, ScoutApplicationStatus $status, ?User $reviewer = null): void
    {
        $application = new ScoutApplication([
            'organisation' => $organisation,
            'scout_role' => 'COACH',
            'phone' => '+250788000000',
            'reference' => 'DEMO-'.$scout->id,
            'reason' => 'I coach youth players and recruit for my club.',
        ]);
        $application->user()->associate($scout);
        $application->forceFill([
            'status' => $status,
            'reviewed_by' => $reviewer?->id,
            'reviewed_at' => $reviewer ? now() : null,
        ])->save();
    }

    /**
     * @param  list<array<string, mixed>>  $sports
     * @param  list<array<string, mixed>>  $milestones
     */
    private function athlete(User $owner, string $firstName, string $lastName, int $age, string $gender, string $district, string $sector, array $sports, string $bio, array $milestones = []): AthleteProfile
    {
        $province = in_array($district, ['Gasabo', 'Kicukiro', 'Nyarugenge'], true) ? 'City of Kigali' : 'Eastern Province';

        return $this->athleteProfileService->publish($owner, [
            'firstName' => $firstName,
            'lastName' => $lastName,
            'dateOfBirth' => Carbon::today(AthleteProfile::TIMEZONE)->subYears($age)->subMonths(4)->toDateString(),
            'gender' => $gender,
            'location' => ['province' => $province, 'district' => $district, 'sector' => $sector],
            'bio' => $bio,
            'sports' => $sports,
            'milestones' => $milestones,
            'guardianRelationship' => $age < 18 ? 'parent' : null,
        ]);
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    private function event(User $organizer, array $attributes, Carbon $startsAt, ?Organization $organization = null): Event
    {
        $event = new Event($attributes + [
            'visibility' => 'PUBLIC',
            'description' => 'Bring sports kit, water and your Vanguard pass. Guardians are welcome to attend.',
            'starts_at' => $startsAt,
            'ends_at' => $startsAt->copy()->addHours(5),
            'fee_rwf' => 0,
            'province' => 'City of Kigali',
            'lat' => -1.95,
            'lng' => 30.11,
        ]);
        $event->forceFill([
            'organizer_id' => $organizer->id,
            'organization_id' => $organization?->id,
            'published_at' => now(),
        ])->save();

        return $event;
    }
}
