<?php

namespace App\Http\Controllers\Registrar;

use App\Enums\Role;
use App\Enums\RosterStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\RosterAthleteResource;
use App\Models\Event;
use App\Models\Organization;
use App\Models\OrganizationRosterEntry;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MatchSetupController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'organizations' => ['required', 'array', 'size:2'],
            'organizations.*' => ['required', 'string', 'distinct', 'exists:organizations,slug'],
            'sport' => ['required', 'string', 'max:16'],
            'event' => ['nullable', 'integer'],
        ]);

        $organizations = Organization::query()
            ->whereIn('slug', $validated['organizations'])
            ->get();
        $event = isset($validated['event']) ? Event::query()->find($validated['event']) : null;
        abort_unless(
            $request->user()->mayArrangeMatch($organizations[0], $organizations[1], $event),
            403,
            'You can only set up matches for an organisation you are a registrar for.',
        );

        $data = $organizations->map(function (Organization $organization) use ($validated): array {
            $entries = OrganizationRosterEntry::query()
                ->where('organization_id', $organization->id)
                ->where('status', RosterStatus::Confirmed)
                ->whereHas('athleteProfile', fn ($query) => $query
                    ->whereNotNull('published_at')
                    ->whereHas('sports', fn ($sports) => $sports->where('sport', $validated['sport'])))
                ->with(['athleteProfile.sports'])
                ->get();

            return [
                'slug' => $organization->slug,
                'name' => $organization->name,
                'athletes' => RosterAthleteResource::collection($entries->pluck('athleteProfile'))->resolve(),
            ];
        });

        $registrars = User::query()
            ->where('account_type', Role::Registrar->value)
            ->orderBy('first_name')
            ->get()
            ->map(fn ($registrar): array => [
                'id' => (string) $registrar->id,
                'name' => trim("{$registrar->first_name} {$registrar->last_name}") ?: 'Registrar',
            ])
            ->values();

        return response()->json(['data' => [
            'organizations' => $data->values(),
            'registrars' => $registrars,
        ]]);
    }
}
