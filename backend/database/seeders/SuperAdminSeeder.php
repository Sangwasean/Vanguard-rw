<?php

namespace Database\Seeders;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

class SuperAdminSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment('local')) {
            throw new RuntimeException('This seeder can only provision a local administrator.');
        }

        $credentials = json_decode((string) fgets(STDIN), true);
        $email = $credentials['email'] ?? null;
        $password = $credentials['password'] ?? null;
        $name = $credentials['name'] ?? null;

        if (! is_string($email) || ! filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 255
            || ! is_string($password) || strlen($password) < 8 || strlen($password) > 72
            || ! is_string($name) || trim($name) === '' || mb_strlen($name) > 80) {
            throw new RuntimeException('Supply a valid email, password, and name as JSON on standard input.');
        }

        $email = strtolower($email);
        $existing = User::whereEmail($email)->first();

        if ($existing) {
            if (! $existing->hasRole(Role::SuperAdmin) || ! Hash::check($password, $existing->password)
                || $existing->first_name !== $name || ! $existing->hasVerifiedEmail() || ! $existing->is_onboarded) {
                throw new RuntimeException('That email already has an account with different details.');
            }

            return;
        }

        $admin = new User;
        $admin->forceFill([
            'email' => $email,
            'password' => $password,
            'first_name' => $name,
            'account_type' => Role::SuperAdmin,
            'email_verified_at' => now(),
            'is_onboarded' => true,
        ])->save();
    }
}
