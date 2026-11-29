<?php

namespace App\Console\Commands;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('users:assign-role {email : The account email address} {role : GUARDIAN, SCOUT, ORG_ADMIN, EVENT_ORGANIZER or SUPER_ADMIN}')]
#[Description('Grant a platform role to an account, including roles users cannot choose themselves')]
class AssignUserRole extends Command
{
    public function handle(): int
    {
        $role = Role::tryFrom(strtoupper((string) $this->argument('role')));

        if (! $role) {
            $this->error('Unknown role. Use one of: '.implode(', ', array_column(Role::cases(), 'value')).'.');

            return self::FAILURE;
        }

        $user = User::whereEmail($this->argument('email'))->first();

        if (! $user) {
            $this->error('No account uses that email address.');

            return self::FAILURE;
        }

        $user->account_type = $role;
        $user->save();

        $this->info("{$user->email} is now {$role->value}.");

        return self::SUCCESS;
    }
}
