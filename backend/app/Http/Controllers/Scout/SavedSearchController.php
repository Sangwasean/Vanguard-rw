<?php

namespace App\Http\Controllers\Scout;

use App\Http\Controllers\Controller;
use App\Http\Requests\DiscoverAthletesRequest;
use App\Models\SavedSearch;
use App\Services\Athletes\AthleteSearch;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Arr;
use Illuminate\Validation\ValidationException;

/**
 * A scout's saved talent searches. Each is private to its owner, and can send a daily alert for newly published
 * athletes who match.
 */
class SavedSearchController extends Controller implements HasMiddleware
{
    public static function middleware(): array
    {
        return [
            new Middleware(function (Request $request, \Closure $next) {
                abort_unless($request->user()?->canSearchAthletes(), 403, 'Saved searches are for people who can search athletes.');

                return $next($request);
            }),
        ];
    }

    public function index(Request $request): JsonResponse
    {
        $searches = SavedSearch::query()->whereBelongsTo($request->user())->latest('id')->get();

        return response()->json(['data' => $searches->map(fn (SavedSearch $search): array => $this->present($search))->all()]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:80'],
            'alerts' => ['sometimes', 'boolean'],
            'filters' => ['required', 'array'],
            ...collect((new DiscoverAthletesRequest)->rules())->only(AthleteSearch::FILTER_KEYS)
                ->mapWithKeys(fn ($rules, string $key): array => ["filters.{$key}" => $rules])
                ->put('filters.positions.*', ['string', 'max:12'])
                ->put('filters.age_max', ['nullable', 'integer', 'between:8,25', 'gte:filters.age_min'])
                ->all(),
        ]);
        if (SavedSearch::query()->whereBelongsTo($request->user())->count() >= SavedSearch::MAX_PER_USER) {
            throw ValidationException::withMessages(['name' => 'You can save up to '.SavedSearch::MAX_PER_USER.' searches. Delete one first.']);
        }

        $filters = array_filter(Arr::only($validated['filters'], AthleteSearch::FILTER_KEYS), fn ($value): bool => $value !== null && $value !== '' && $value !== []);
        if ($filters === []) {
            throw ValidationException::withMessages(['filters' => 'Choose at least one filter before saving a search.']);
        }

        $search = $request->user()->savedSearches()->create([
            'name' => trim($validated['name']),
            'filters' => $filters,
            'alerts' => $validated['alerts'] ?? true,
            'last_checked_at' => now(),
        ]);

        return response()->json(['data' => $this->present($search)], 201);
    }

    public function update(Request $request, SavedSearch $savedSearch): JsonResponse
    {
        abort_unless($savedSearch->user_id === $request->user()->id, 404);
        $savedSearch->update($request->validate([
            'name' => ['sometimes', 'string', 'min:2', 'max:80'],
            'alerts' => ['sometimes', 'boolean'],
        ]));

        return response()->json(['data' => $this->present($savedSearch)]);
    }

    public function destroy(Request $request, SavedSearch $savedSearch): Response
    {
        abort_unless($savedSearch->user_id === $request->user()->id, 404);
        $savedSearch->delete();

        return response()->noContent();
    }

    /** @return array<string, mixed> */
    private function present(SavedSearch $search): array
    {
        return [
            'id' => (string) $search->id,
            'name' => $search->name,
            'filters' => (object) $search->filters,
            'alerts' => $search->alerts,
            'matches' => $search->matches()->count(),
            'createdAt' => $search->created_at->toIso8601String(),
        ];
    }
}
