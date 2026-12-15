<?php

namespace Database\Seeders;

use App\Enums\OrganizationType;
use App\Enums\Role;
use App\Enums\RosterInitiator;
use App\Enums\RosterStatus;
use App\Models\AthleteProfile;
use App\Models\Organization;
use App\Models\OrganizationRosterEntry;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Additive, repeatable local sample data for clubs, academies, federations, registrars, guardians, and athletes.
 */
class VanguardSampleDataSeeder extends Seeder
{
    private const PASSWORD = DemoDataSeeder::DEMO_PASSWORD;

    /** @var list<string> */
    private const SPORTS = ['SOCCER', 'BASKETBALL', 'VOLLEYBALL', 'HANDBALL', 'SWIMMING', 'NETBALL'];

    /** @var list<array{string, string, string}> */
    private const LOCATIONS = [
        ['City of Kigali', 'Gasabo', 'Remera'],
        ['City of Kigali', 'Kicukiro', 'Niboye'],
        ['City of Kigali', 'Nyarugenge', 'Nyamirambo'],
        ['Southern Province', 'Huye', 'Ngoma'],
        ['Western Province', 'Rubavu', 'Gisenyi'],
        ['Northern Province', 'Musanze', 'Muhoza'],
        ['Eastern Province', 'Rwamagana', 'Kigabiro'],
        ['Eastern Province', 'Bugesera', 'Nyamata'],
        ['Southern Province', 'Muhanga', 'Shyogwe'],
        ['Western Province', 'Karongi', 'Bwishyura'],
        ['Northern Province', 'Gicumbi', 'Byumba'],
        ['Eastern Province', 'Kayonza', 'Mukarange'],
    ];

    /** @var list<string> */
    private const FIRST_NAMES = [
        'Aline', 'Ange', 'Belyse', 'Clarisse', 'Diane', 'Esther', 'Fiona', 'Gisele', 'Honorine', 'Ines',
        'Josiane', 'Keza', 'Liliane', 'Mireille', 'Nadine', 'Odile', 'Alain', 'Bosco', 'Cedric', 'David',
        'Emmanuel', 'Fabrice', 'Gilbert', 'Herve', 'Innocent', 'Jules', 'Kevin', 'Landry', 'Moise', 'Norbert',
        'Olivier', 'Patrick', 'Remy', 'Samuel', 'Thierry', 'Yves',
    ];

    /** @var list<string> */
    private const LAST_NAMES = [
        'Mugisha', 'Uwimana', 'Niyonzima', 'Hakizimana', 'Mukamana', 'Ndayishimiye', 'Iradukunda',
        'Nshimiyimana', 'Uwase', 'Bizimana', 'Ingabire', 'Habimana', 'Kayitesi', 'Mutoni', 'Nkurunziza',
    ];

    /** @var array<string, list<string>> */
    private const POSITIONS = [
        'SOCCER' => ['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST'],
        'BASKETBALL' => ['PG', 'SG', 'SF', 'PF', 'C'],
        'VOLLEYBALL' => ['SETTER', 'OUTSIDE', 'MIDDLE', 'OPPOSITE', 'LIBERO'],
        'HANDBALL' => ['GK', 'WING', 'PIVOT', 'BACK'],
        'SWIMMING' => [],
        'NETBALL' => ['GS', 'GA', 'WA', 'C', 'WD', 'GD', 'GK'],
    ];

    public function run(): void
    {
        if (! app()->environment('local')) {
            throw new RuntimeException('Sample data can only be seeded when APP_ENV=local.');
        }

        $this->updateExistingDemoPasswords();
        $organizations = $this->seedOrganizations();
        $guardians = $this->seedGuardians();
        $this->seedTeamsAndAthletes($organizations, $guardians);

        $this->command?->info('Sample data is ready: 6 clubs, 6 academies, 3 federations, 12 registrars, 60 guardians, and 144 athletes (120 guardian-managed, 24 with athlete accounts).');
        $this->command?->info('All seeded accounts use password: '.self::PASSWORD);
    }

    /** @return list<Organization> */
    private function seedOrganizations(): array
    {
        $places = self::LOCATIONS;
        $organizations = [];
        $specifications = [];

        foreach (range(1, 6) as $number) {
            $specifications[] = [
                'type' => OrganizationType::Club,
                'name' => ['Kigali United Youth Club', 'Huye Stars Club', 'Rubavu Lakeside Club', 'Musanze Mountain Club', 'Rwamagana Lions Club', 'Bugesera Falcons Club'][$number - 1],
                'slug' => sprintf('sample-club-%02d', $number),
            ];
            $specifications[] = [
                'type' => OrganizationType::Academy,
                'name' => ['Remera Rising Academy', 'Kicukiro Future Academy', 'Huye Skills Academy', 'Rubavu Waves Academy', 'Musanze Talent Academy', 'Eastern Stars Academy'][$number - 1],
                'slug' => sprintf('sample-academy-%02d', $number),
            ];
        }

        foreach (range(1, 3) as $number) {
            $specifications[] = [
                'type' => OrganizationType::Federation,
                'name' => ['Rwanda Youth Sports Federation', 'Eastern Province Sports Association', 'Rwanda Schools Sports Union'][$number - 1],
                'slug' => sprintf('sample-federation-%02d', $number),
            ];
        }

        foreach ($specifications as $index => $specification) {
            [$province, $district, $sector] = $places[$index % count($places)];
            $organization = Organization::query()->where('slug', $specification['slug'])->first() ?? new Organization;
            $organization->fill([
                'name' => $specification['name'],
                'type' => $specification['type'],
                'country' => 'Rwanda',
                'sports' => self::SPORTS,
                'province' => $province,
                'district' => $district,
                'sector' => $sector,
                'founded' => 2010 + ($index % 14),
                'description' => $specification['name'].' develops young athletes and supports organised sport in Rwanda.',
                'age_groups' => ['U14', 'U16', 'U18'],
                'schedule' => 'Tuesday, Thursday and Saturday afternoons',
                'facilities' => 'Training field and community sports courts',
                'contact_email' => sprintf('contact.%s@vanguard.test', $specification['slug']),
                'affiliation' => $specification['type'] === OrganizationType::Federation ? 'National sports network' : 'Rwanda youth sports network',
                'license_number' => strtoupper(Str::random(3)).'-'.str_pad((string) ($index + 1), 5, '0', STR_PAD_LEFT),
            ]);
            $organization->forceFill(['slug' => $specification['slug'], 'verified_at' => now()])->save();

            $administrator = $this->account(
                sprintf('sample.orgadmin.%02d@vanguard.test', $index + 1),
                self::FIRST_NAMES[$index],
                self::LAST_NAMES[$index],
                Role::OrgAdmin,
            );
            $organization->admins()->syncWithoutDetaching([$administrator->id]);

            if ($specification['type'] !== OrganizationType::Federation) {
                $registrar = $this->account(
                    sprintf('sample.registrar.%02d@vanguard.test', $index + 1),
                    self::FIRST_NAMES[($index + 8) % count(self::FIRST_NAMES)],
                    self::LAST_NAMES[($index + 5) % count(self::LAST_NAMES)],
                    Role::Registrar,
                );
                $organization->registrars()->syncWithoutDetaching([
                    $registrar->id => ['appointed_by_id' => $administrator->id],
                ]);
            }

            $organizations[] = $organization;
        }

        return $organizations;
    }

    /** @return list<User> */
    private function seedGuardians(): array
    {
        $guardians = [];
        foreach (range(1, 60) as $number) {
            $guardians[] = $this->account(
                sprintf('sample.guardian.%03d@vanguard.test', $number),
                self::FIRST_NAMES[($number + 2) % count(self::FIRST_NAMES)],
                self::LAST_NAMES[($number + 7) % count(self::LAST_NAMES)],
                Role::Guardian,
            );
        }

        return $guardians;
    }

    /** @param list<Organization> $organizations
     * @param  list<User>  $guardians
     */
    private function seedTeamsAndAthletes(array $organizations, array $guardians): void
    {
        $teamOrganizations = array_values(array_filter(
            $organizations,
            fn (Organization $organization): bool => $organization->type !== OrganizationType::Federation,
        ));
        $athleteNumber = 0;

        foreach ($teamOrganizations as $teamIndex => $organization) {
            $registrar = $organization->registrars()->firstOrFail();
            foreach (range(1, 10) as $teamMember) {
                $athleteNumber++;
                $guardian = $guardians[intdiv($athleteNumber - 1, 2)];
                $sport = self::SPORTS[($teamMember - 1) % count(self::SPORTS)];
                $positionOptions = self::POSITIONS[$sport];
                $position = $positionOptions === [] ? null : $positionOptions[($athleteNumber + $teamIndex) % count($positionOptions)];
                [$province, $district, $sector] = self::LOCATIONS[$teamIndex % count(self::LOCATIONS)];
                $firstName = self::FIRST_NAMES[($athleteNumber + 12) % count(self::FIRST_NAMES)];
                $lastName = self::LAST_NAMES[($athleteNumber + 3) % count(self::LAST_NAMES)];
                $age = 12 + ($athleteNumber % 6);
                $slug = sprintf('sample-athlete-%03d', $athleteNumber);

                $athlete = AthleteProfile::query()->firstOrNew(['slug' => $slug]);
                $athlete->fill([
                    'first_name' => $firstName,
                    'last_name' => $lastName,
                    'date_of_birth' => Carbon::today(AthleteProfile::TIMEZONE)->subYears($age)->subMonths(($athleteNumber % 10) + 1)->toDateString(),
                    'gender' => $athleteNumber % 2 === 0 ? 'FEMALE' : 'MALE',
                    'province' => $province,
                    'district' => $district,
                    'sector' => $sector,
                    'bio' => $firstName.' is a '.$sport.' athlete developing skills with '.$organization->name.'.',
                    'height_cm' => 145 + ($athleteNumber % 35),
                    'weight_kg' => 38 + ($athleteNumber % 28),
                    'guardian_relationship' => 'parent',
                ]);
                $athlete->forceFill([
                    'owner_id' => $guardian->id,
                    'slug' => $slug,
                    'owner_email' => $guardian->email,
                    'owner_confirmed_at' => now(),
                    'published_at' => now(),
                    'verified_at' => $athleteNumber % 3 === 0 ? now() : null,
                ])->save();
                $athlete->sports()->updateOrCreate(['sport' => $sport], [
                    'is_primary' => true,
                    'position' => $position,
                    'dominant_side' => $sport === 'SOCCER' ? ($athleteNumber % 2 === 0 ? 'LEFT' : 'RIGHT') : null,
                    'years_playing' => 2 + ($athleteNumber % 8),
                    'style' => $sport === 'SWIMMING' ? 'FREESTYLE' : null,
                ]);

                $rosterEntry = OrganizationRosterEntry::query()->firstOrNew([
                    'organization_id' => $organization->id,
                    'athlete_profile_id' => $athlete->id,
                ]);
                $rosterEntry->forceFill([
                    'status' => RosterStatus::Confirmed,
                    'initiated_by' => RosterInitiator::Organization,
                    'invited_by_id' => $registrar->id,
                    'responded_at' => now(),
                ])->save();
            }
        }

        $this->seedAdultAthletes($teamOrganizations);
    }

    /** @param list<Organization> $organizations */
    private function seedAdultAthletes(array $organizations): void
    {
        $athleteNumber = 0;
        foreach ($organizations as $teamIndex => $organization) {
            $registrar = $organization->registrars()->firstOrFail();
            foreach (range(1, 2) as $teamMember) {
                $athleteNumber++;
                $sport = self::SPORTS[$teamMember - 1];
                $positions = self::POSITIONS[$sport];
                $position = $positions[($athleteNumber + $teamIndex) % count($positions)];
                [$province, $district, $sector] = self::LOCATIONS[$teamIndex % count(self::LOCATIONS)];
                $firstName = self::FIRST_NAMES[($athleteNumber + 21) % count(self::FIRST_NAMES)];
                $lastName = self::LAST_NAMES[($athleteNumber + 9) % count(self::LAST_NAMES)];
                $email = sprintf('sample.athlete.%03d@vanguard.test', $athleteNumber);
                $account = $this->account($email, $firstName, $lastName, Role::Athlete);
                $slug = sprintf('sample-adult-athlete-%03d', $athleteNumber);

                $athlete = AthleteProfile::query()->where('slug', $slug)->first() ?? new AthleteProfile;
                $athlete->fill([
                    'first_name' => $firstName,
                    'last_name' => $lastName,
                    'date_of_birth' => Carbon::today(AthleteProfile::TIMEZONE)->subYears(18 + ($athleteNumber % 6))->subMonths(($athleteNumber % 10) + 1)->toDateString(),
                    'gender' => $athleteNumber % 2 === 0 ? 'FEMALE' : 'MALE',
                    'province' => $province,
                    'district' => $district,
                    'sector' => $sector,
                    'bio' => $firstName.' is an adult '.$sport.' athlete with '.$organization->name.'.',
                    'height_cm' => 160 + ($athleteNumber % 28),
                    'weight_kg' => 52 + ($athleteNumber % 30),
                    'guardian_relationship' => null,
                ]);
                $athlete->forceFill([
                    'slug' => $slug,
                    'owner_id' => $account->id,
                    'owner_email' => $account->email,
                    'owner_confirmed_at' => now(),
                    'published_at' => now(),
                    'verified_at' => $athleteNumber % 2 === 0 ? now() : null,
                ])->save();
                $athlete->sports()->updateOrCreate(['sport' => $sport], [
                    'is_primary' => true,
                    'position' => $position,
                    'dominant_side' => $sport === 'SOCCER' ? ($athleteNumber % 2 === 0 ? 'LEFT' : 'RIGHT') : null,
                    'years_playing' => 3 + ($athleteNumber % 8),
                    'style' => null,
                ]);

                $rosterEntry = OrganizationRosterEntry::query()->firstOrNew([
                    'organization_id' => $organization->id,
                    'athlete_profile_id' => $athlete->id,
                ]);
                $rosterEntry->forceFill([
                    'status' => RosterStatus::Confirmed,
                    'initiated_by' => RosterInitiator::Organization,
                    'invited_by_id' => $registrar->id,
                    'responded_at' => now(),
                ])->save();
            }
        }
    }

    private function account(string $email, string $firstName, string $lastName, Role $role): User
    {
        $account = User::query()->firstOrNew(['email' => $email]);
        $account->forceFill([
            'first_name' => $firstName,
            'last_name' => $lastName,
            'password' => Hash::make(self::PASSWORD),
            'account_type' => $role,
            'email_verified_at' => now(),
            'is_onboarded' => true,
            'onboarding_goal' => match ($role) {
                Role::Guardian => 'manage_athlete',
                Role::Athlete => 'my_profile',
                Role::OrgAdmin => 'create_club_academy',
                Role::Registrar => 'registrar',
                default => null,
            },
        ])->save();

        return $account;
    }

    private function updateExistingDemoPasswords(): void
    {
        $emails = [
            'admin@vanguard.test', 'guardian@vanguard.test', 'guardian2@vanguard.test', 'scout@vanguard.test',
            'pending.scout@vanguard.test', 'club@vanguard.test', 'organizer@vanguard.test', 'athlete@vanguard.test',
            'registrar@vanguard.test', 'coach@vanguard.test', 'newcoach@vanguard.test', 'newuser@vanguard.test',
            'families@vanguard.test',
        ];

        User::query()->whereIn('email', $emails)->each(function (User $user): void {
            $user->forceFill(['password' => Hash::make(self::PASSWORD)])->save();
        });
    }
}
