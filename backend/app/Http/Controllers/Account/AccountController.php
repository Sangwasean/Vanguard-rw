<?php

namespace App\Http\Controllers\Account;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\Account\AccountDataExporter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AccountController extends Controller
{
    /**
     * Everything Vanguard stores about the signed-in user, as a JSON download.
     */
    public function export(Request $request, AccountDataExporter $exporter): JsonResponse
    {
        return response()
            ->json($exporter->export($request->user()), 200, [], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE)
            ->header('Content-Disposition', 'attachment; filename="vanguard-my-data.json"')
            ->header('Cache-Control', 'private, no-store');
    }

    /**
     * Permanently delete the account and every athlete profile it manages, after re-checking the password.
     */
    public function destroy(Request $request): Response
    {
        $validated = $request->validate([
            'password' => ['required', 'string'],
        ]);
        $user = $request->user();

        if (! Hash::check($validated['password'], $user->password)) {
            throw ValidationException::withMessages(['password' => 'That password is not correct.']);
        }

        if ($user->hasRole(Role::SuperAdmin) && User::where('account_type', Role::SuperAdmin->value)->count() === 1) {
            throw ValidationException::withMessages([
                'password' => 'You are the only platform admin. Make someone else an admin before deleting this account.',
            ]);
        }

        DB::transaction(function () use ($user): void {
            // Delete profiles one by one so each removes its stored ID documents.
            $user->athleteProfiles()->get()->each->delete();
            $user->notifications()->delete();
            $user->tokens()->delete();
            DB::table('athlete_drafts')->where('user_id', $user->id)->delete();
            $user->delete();
        });

        return response()->noContent();
    }
}
