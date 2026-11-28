<?php

namespace App\Http\Controllers;

use App\Http\Requests\DiscoverAthletesRequest;
use App\Http\Resources\AthleteProfileResource;
use App\Models\AthleteProfile;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Carbon;

class DiscoverAthletesController extends Controller
{
    /**
     * Search published athlete portfolios. Verified athletes come first, then the youngest.
     */
    public function __invoke(DiscoverAthletesRequest $request): AnonymousResourceCollection
    {
        $filters = $request->validated();
        $today = Carbon::today(AthleteProfile::TIMEZONE);
        $positions = $filters['positions'] ?? [];

        $athletes = AthleteProfile::query()
            ->published()
            ->with(['sports', 'milestones'])
            ->when($filters['q'] ?? null, function (Builder $query, string $search) use ($today): void {
                $query->where(function (Builder $query) use ($search, $today): void {
                    $query->whereLike('first_name', "%{$search}%")
                        ->orWhere(function (Builder $query) use ($search, $today): void {
                            $query->whereLike('last_name', "%{$search}%")
                                ->whereDate('date_of_birth', '<=', $today->copy()->subYears(18));
                        });
                });
            })
            ->when(($filters['sport'] ?? null) || $positions, function (Builder $query) use ($filters, $positions): void {
                $query->whereHas('sports', function (Builder $query) use ($filters, $positions): void {
                    $query->when($filters['sport'] ?? null, fn (Builder $query, string $sport) => $query->where('sport', $sport))
                        ->when($positions, fn (Builder $query) => $query->whereIn('position', $positions));
                });
            })
            ->when($filters['province'] ?? null, fn (Builder $query, string $province) => $query->where('province', $province))
            ->when($filters['district'] ?? null, fn (Builder $query, string $district) => $query->where('district', $district))
            ->when($filters['sector'] ?? null, fn (Builder $query, string $sector) => $query->where('sector', $sector))
            ->when(isset($filters['age_min']), fn (Builder $query) => $query->whereDate('date_of_birth', '<=', $today->copy()->subYears($filters['age_min'])))
            ->when(isset($filters['age_max']), fn (Builder $query) => $query->whereDate('date_of_birth', '>', $today->copy()->subYears($filters['age_max'] + 1)))
            ->when($request->boolean('verified'), fn (Builder $query) => $query->whereNotNull('verified_at'))
            ->orderByRaw('verified_at is null')
            ->orderByDesc('date_of_birth')
            ->orderBy('id')
            ->paginate($filters['per_page'] ?? 24)
            ->withQueryString();

        return AthleteProfileResource::collection($athletes);
    }
}
