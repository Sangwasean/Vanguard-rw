<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        if ($this->command && app()->environment('local')) {
            $this->call([
                DemoDataSeeder::class,
                VanguardSampleDataSeeder::class,
            ]);
        }
    }
}
