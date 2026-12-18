<?php

namespace App\Http\Controllers\Scout;

use App\Http\Controllers\Controller;
use App\Http\Requests\SaveAthleteDraftRequest;
use App\Models\AthleteProfile;
use App\Services\Athletes\PlayerComparison;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Two to four published athletes side by side for one sport, for people who can view talent.
 */
class ComparePlayersController extends Controller
{
    public const MIN_PLAYERS = 2;

    public const MAX_PLAYERS = 4;

    public function __invoke(Request $request, PlayerComparison $comparison): JsonResponse
    {
        abort_unless($request->user()->canViewTalent(), 403, 'Only verified scouts, coaches and clubs can compare athletes.');

        $validated = $request->validate([
            'sport' => ['required', 'string', Rule::in(array_keys(SaveAthleteDraftRequest::POSITIONS))],
            'athletes' => ['required', 'string', 'regex:/^\d+(,\d+)*$/'],
        ], [
            'athletes.regex' => 'Choose the athletes to compare.',
        ]);

        $ids = array_values(array_unique(array_map('intval', explode(',', $validated['athletes']))));
        if (count($ids) < self::MIN_PLAYERS || count($ids) > self::MAX_PLAYERS) {
            throw ValidationException::withMessages(['athletes' => 'Compare between '.self::MIN_PLAYERS.' and '.self::MAX_PLAYERS.' different athletes.']);
        }

        $found = AthleteProfile::query()->published()->whereKey($ids)->with('sports')->get()->keyBy('id');
        if ($found->count() !== count($ids)) {
            throw ValidationException::withMessages(['athletes' => 'One or more of these athletes is not available.']);
        }

        $athletes = collect($ids)->map(fn (int $id): AthleteProfile => $found[$id]);

        return response()
            ->json(['data' => $comparison->compare($validated['sport'], $athletes)])
            ->header('Cache-Control', 'private, no-store');
    }
}
