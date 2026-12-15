<?php

namespace App\Http\Resources;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A scout's public profile. Never includes their email, phone or reference.
 *
 * @mixin User
 */
class ScoutProfileResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $application = $this->scoutApplication;

        return [
            'id' => (string) $this->id,
            'name' => trim("{$this->first_name} {$this->last_name}") ?: 'Vanguard scout',
            'avatarUrl' => $this->avatarUrl(),
            'title' => $application->scout_role,
            'organisation' => $application->organisation,
            'bio' => $application->bio ?? '',
            'sports' => $application->sports ?? [],
            'districts' => $application->districts ?? [],
            'verified' => $application->isApproved(),
            'verifiedSince' => $application->isApproved() ? $application->reviewed_at?->toIso8601String() : null,
            'memberSince' => $this->created_at?->toIso8601String(),
            'approvedContactRequests' => (int) $this->approved_contact_requests_count,
            'isMe' => $request->user()?->is($this->resource) ?? false,
        ];
    }
}
