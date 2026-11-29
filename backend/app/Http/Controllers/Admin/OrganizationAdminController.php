<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Platform administration of organizations: every organization with its administrators, and verification.
 */
class OrganizationAdminController extends Controller
{
    public function index(): JsonResponse
    {
        $organizations = Organization::query()
            ->with('admins:id,first_name,last_name,email')
            ->withCount(['confirmedRosterEntries', 'followers'])
            ->orderBy('name')
            ->get();

        return response()->json(['data' => $organizations->map(fn (Organization $organization): array => $this->present($organization))->all()]);
    }

    /**
     * Mark an organization as checked by the platform, or remove that mark.
     */
    public function verify(Request $request, Organization $organization): JsonResponse
    {
        $validated = $request->validate(['verified' => ['required', 'boolean']]);

        $organization->verified_at = $validated['verified'] ? ($organization->verified_at ?? now()) : null;
        $organization->save();

        return response()->json(['data' => $this->present(
            $organization->load('admins:id,first_name,last_name,email')->loadCount(['confirmedRosterEntries', 'followers']),
        )]);
    }

    /**
     * @return array<string, mixed>
     */
    private function present(Organization $organization): array
    {
        return [
            'id' => (string) $organization->id,
            'slug' => $organization->slug,
            'name' => $organization->name,
            'type' => $organization->type->value,
            'district' => $organization->district,
            'province' => $organization->province,
            'verified' => $organization->verified_at !== null,
            'rosterCount' => (int) $organization->confirmed_roster_entries_count,
            'followers' => (int) $organization->followers_count,
            'createdAt' => $organization->created_at->toIso8601String(),
            'admins' => $organization->admins->map(fn (User $admin): array => [
                'id' => (string) $admin->id,
                'name' => trim("{$admin->first_name} {$admin->last_name}") ?: $admin->email,
                'email' => $admin->email,
            ])->all(),
        ];
    }
}
