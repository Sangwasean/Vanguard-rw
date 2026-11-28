<?php

namespace App\Http\Controllers\Admin;

use App\Enums\Role;
use App\Enums\ScoutApplicationStatus;
use App\Enums\VerificationStatus;
use App\Http\Controllers\Controller;
use App\Models\AthleteProfile;
use App\Models\AthleteVerification;
use App\Models\Event;
use App\Models\Organization;
use App\Models\ScoutApplication;
use App\Models\User;
use Illuminate\Http\JsonResponse;

/**
 * Platform totals and the oldest items waiting for a platform administrator.
 */
class AdminOverviewController extends Controller
{
    private const QUEUE_PREVIEW = 5;

    public function __invoke(): JsonResponse
    {
        $usersByRole = User::query()
            ->selectRaw('account_type, count(*) as total')
            ->groupBy('account_type')
            ->pluck('total', 'account_type');

        $roleCounts = collect(Role::cases())
            ->mapWithKeys(fn (Role $role): array => [$role->value => (int) ($usersByRole[$role->value] ?? 0)])
            ->put('NONE', (int) ($usersByRole[''] ?? 0))
            ->all();

        $pendingScouts = ScoutApplication::query()
            ->where('status', ScoutApplicationStatus::Pending)
            ->with('user:id,first_name,last_name,email')
            ->oldest()
            ->limit(self::QUEUE_PREVIEW)
            ->get();

        $pendingVerifications = AthleteVerification::query()
            ->where('status', VerificationStatus::Pending)
            ->with('athleteProfile:id,slug,first_name,last_name')
            ->oldest()
            ->limit(self::QUEUE_PREVIEW)
            ->get();

        return response()->json(['data' => [
            'counts' => [
                'pendingScoutApplications' => ScoutApplication::where('status', ScoutApplicationStatus::Pending)->count(),
                'pendingVerifications' => AthleteVerification::where('status', VerificationStatus::Pending)->count(),
                'users' => array_sum($roleCounts),
                'usersByRole' => $roleCounts,
                'publishedAthletes' => AthleteProfile::published()->count(),
                'verifiedAthletes' => AthleteProfile::published()->whereNotNull('verified_at')->count(),
                'upcomingEvents' => Event::query()
                    ->whereNotNull('published_at')
                    ->whereNull('cancelled_at')
                    ->where('starts_at', '>', now())
                    ->count(),
                'organizations' => Organization::count(),
                'verifiedOrganizations' => Organization::whereNotNull('verified_at')->count(),
            ],
            'pendingScoutApplications' => $pendingScouts->map(fn (ScoutApplication $application): array => [
                'id' => (string) $application->id,
                'name' => trim("{$application->user?->first_name} {$application->user?->last_name}") ?: $application->user?->email,
                'organisation' => $application->organisation,
                'submittedAt' => $application->created_at->toIso8601String(),
            ])->all(),
            'pendingVerifications' => $pendingVerifications->map(fn (AthleteVerification $verification): array => [
                'id' => (string) $verification->id,
                'athleteName' => trim("{$verification->athleteProfile?->first_name} {$verification->athleteProfile?->last_name}"),
                'documentType' => $verification->document_type->value,
                'submittedAt' => $verification->created_at->toIso8601String(),
            ])->all(),
        ]]);
    }
}
