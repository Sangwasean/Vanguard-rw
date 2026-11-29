<?php

namespace App\Http\Controllers;

use App\Models\Organization;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Following an organization. Any signed-in account can follow; counts are public, follower identities are not.
 */
class OrganizationFollowController extends Controller
{
    /**
     * Slugs of the organizations the signed-in user follows.
     */
    public function index(Request $request): JsonResponse
    {
        $slugs = Organization::query()
            ->whereHas('followers', fn ($query) => $query->whereKey($request->user()->id))
            ->orderBy('name')
            ->pluck('slug');

        return response()->json(['data' => $slugs]);
    }

    public function store(Request $request, Organization $organization): JsonResponse
    {
        $organization->followers()->syncWithoutDetaching([$request->user()->id]);

        return $this->state($organization, true);
    }

    public function destroy(Request $request, Organization $organization): JsonResponse
    {
        $organization->followers()->detach($request->user()->id);

        return $this->state($organization, false);
    }

    private function state(Organization $organization, bool $following): JsonResponse
    {
        return response()->json(['data' => [
            'following' => $following,
            'followers' => $organization->followers()->count(),
        ]]);
    }
}
