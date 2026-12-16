<?php

namespace App\Http\Resources;

use App\Models\Organization;
use App\Models\OrganizationAnnouncement;
use App\Models\OrganizationRosterEntry;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * An organization in the shape of the frontend `Org` type. The confirmed roster, coaches and announcements
 * are included when they were loaded (the detail page), and only a roster count otherwise.
 *
 * @mixin Organization
 */
class OrganizationResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'slug' => $this->slug,
            'name' => $this->name,
            'type' => $this->type->value,
            'country' => $this->country,
            'sports' => $this->sports,
            'province' => $this->province,
            'district' => $this->district,
            'sector' => $this->sector ?? '',
            'verified' => $this->verified_at !== null,
            'founded' => $this->founded,
            'description' => $this->description ?? '',
            'ageGroups' => $this->age_groups,
            'schedule' => $this->schedule ?? '',
            'facilities' => $this->facilities ?? '',
            'contactEmail' => $this->contact_email ?? '',
            'affiliation' => $this->affiliation ?? '',
            'licenseNumber' => $this->license_number ?? '',
            'followers' => (int) ($this->followers_count ?? 0),
            'rosterCount' => $this->whenCounted('confirmedRosterEntries', fn (): int => $this->confirmed_roster_entries_count),
            'announcements' => $this->whenLoaded('announcements', fn (): array => $this->announcements
                ->map(fn (OrganizationAnnouncement $announcement): array => [
                    'id' => (string) $announcement->id,
                    'body' => $announcement->body,
                    'date' => $announcement->created_at->toIso8601String(),
                ])->all(), []),
            'coaches' => $this->whenLoaded('coaches', fn (): array => $this->coaches
                ->map(fn (User $coach): array => [
                    'id' => (string) $coach->id,
                    'name' => trim("{$coach->first_name} {$coach->last_name}") ?: 'Coach',
                    'avatarUrl' => $coach->avatarUrl(),
                    'title' => $coach->pivot->title,
                ])->all(), []),
            'roster' => $this->whenLoaded('confirmedRosterEntries', fn () => RosterAthleteResource::collection(
                $this->confirmedRosterEntries->map(fn (OrganizationRosterEntry $entry) => $entry->athleteProfile),
            )),
        ];
    }
}
