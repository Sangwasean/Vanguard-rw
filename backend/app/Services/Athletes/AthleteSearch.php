<?php

namespace App\Services\Athletes;

use App\Models\AthleteProfile;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;

/**
 * The talent search filters, shared by Discover, saved-search alerts and recommendations so they always agree on who
 * matches. Minors' last names are never searchable.
 */
class AthleteSearch
{
    /** The filters a search (or a saved search) can use. */
    public const FILTER_KEYS = ['q', 'sport', 'positions', 'province', 'district', 'sector', 'age_min', 'age_max', 'verified'];

    /**
     * Published athletes matching the filters, unordered.
     *
     * @param  array<string, mixed>  $filters
     * @return Builder<AthleteProfile>
     */
    public static function query(array $filters): Builder
    {
        $today = Carbon::today(AthleteProfile::TIMEZONE);
        $positions = $filters['positions'] ?? [];

        return AthleteProfile::query()
            ->published()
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
            ->when(isset($filters['age_min']), fn (Builder $query) => $query->whereDate('date_of_birth', '<=', $today->copy()->subYears((int) $filters['age_min'])))
            ->when(isset($filters['age_max']), fn (Builder $query) => $query->whereDate('date_of_birth', '>', $today->copy()->subYears((int) $filters['age_max'] + 1)))
            ->when(filter_var($filters['verified'] ?? false, FILTER_VALIDATE_BOOL), fn (Builder $query) => $query->whereNotNull('verified_at'));
    }
}
