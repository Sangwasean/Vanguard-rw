<?php

namespace App\Http\Resources;

use App\Enums\Role;
use App\Models\Event;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * An event in the shape of the frontend `EventItem` type. Expects `registrations_count` to be loaded.
 *
 * @mixin Event
 */
class EventResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $viewer = $request->user('sanctum');
        $canManage = (bool) $viewer?->can('manage', $this->resource);

        return [
            'id' => (string) $this->id,
            'type' => $this->type,
            'visibility' => $this->visibility,
            'sport' => $this->sport,
            'title' => $this->title,
            'description' => $this->description,
            'startsAt' => $this->starts_at->toIso8601String(),
            'endsAt' => $this->ends_at->toIso8601String(),
            'registrationDeadline' => $this->registration_deadline?->toIso8601String(),
            'feeRwf' => $this->fee_rwf,
            'capacity' => $this->capacity,
            'registered' => (int) ($this->registrations_count ?? 0),
            'minAge' => $this->min_age,
            'maxAge' => $this->max_age,
            'gender' => $this->gender,
            'host' => $this->host_name,
            'organization' => $this->whenLoaded('organization', fn (): ?array => $this->organization ? [
                'slug' => $this->organization->slug,
                'name' => $this->organization->name,
            ] : null, null),
            'opponentOrganization' => $this->whenLoaded('opponentOrganization', fn (): ?array => $this->opponentOrganization ? [
                'slug' => $this->opponentOrganization->slug,
                'name' => $this->opponentOrganization->name,
            ] : null, null),
            'organizer' => $this->whenLoaded('organizer', fn (): ?array => $this->organizer?->hasRole(Role::EventOrganizer) ? [
                'id' => (string) $this->organizer->id,
                'name' => trim("{$this->organizer->first_name} {$this->organizer->last_name}") ?: 'Event organiser',
                'avatarUrl' => $this->organizer->avatarUrl(),
            ] : null, null),
            'province' => $this->province,
            'district' => $this->district,
            'sector' => $this->sector ?? '',
            'venue' => $this->venue_name,
            'lat' => $this->lat,
            'lng' => $this->lng,
            'cancelled' => $this->isCancelled(),
            'startedAt' => $this->started_at?->toIso8601String(),
            'acceptingRegistrations' => $this->acceptsRegistrations(),
            'isOrganizer' => $canManage,
            'assignedRegistrars' => $this->when($canManage && $this->relationLoaded('assignedRegistrars'), fn (): array => $this->assignedRegistrars
                ->map(fn ($registrar): array => [
                    'id' => (string) $registrar->id,
                    'name' => trim("{$registrar->first_name} {$registrar->last_name}") ?: $registrar->email,
                    'avatarUrl' => $registrar->avatarUrl(),
                ])->values()->all()),
            'lineups' => $this->when($canManage && $this->relationLoaded('lineupEntries'), fn (): array => $this->lineupEntries
                ->map(fn ($entry): array => [
                    'organizationSlug' => $entry->organization?->slug,
                    'organizationName' => $entry->organization?->name,
                    'athleteId' => (string) $entry->athlete_profile_id,
                    'athleteName' => trim("{$entry->athlete?->first_name} {$entry->athlete?->last_name}"),
                    'jerseyNumber' => (int) $entry->jersey_number,
                ])->values()->all()),
        ];
    }
}
