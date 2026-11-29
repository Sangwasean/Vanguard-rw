<?php

namespace App\Http\Controllers;

use App\Models\AthleteProfile;
use App\Models\Event;
use App\Models\Organization;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;

class PublicStatsController extends Controller
{
    private const CACHE_SECONDS = 300;

    /**
     * Platform-wide counts for the homepage. Aggregates only: no athlete is identifiable from them.
     */
    public function __invoke(): JsonResponse
    {
        $stats = Cache::remember('public-stats', self::CACHE_SECONDS, function (): array {
            $athleteDistricts = AthleteProfile::query()->published()->distinct()->pluck('district');
            $organizationDistricts = Organization::query()->distinct()->pluck('district');
            $eventDistricts = Event::query()->listed()->distinct()->pluck('district');

            return [
                'athletes' => AthleteProfile::query()->published()->count(),
                'verifiedAthletes' => AthleteProfile::query()->published()->whereNotNull('verified_at')->count(),
                'organizations' => Organization::query()->count(),
                'upcomingEvents' => Event::query()->listed()->where('starts_at', '>=', now())->count(),
                'districts' => $athleteDistricts->merge($organizationDistricts)->merge($eventDistricts)
                    ->filter()->unique()->count(),
            ];
        });

        return response()->json(['data' => $stats])
            ->header('Cache-Control', 'public, max-age=60');
    }
}
