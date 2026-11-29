<?php

namespace App\Http\Controllers;

use App\Models\Organization;
use App\Models\OrganizationAnnouncement;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

class OrganizationAnnouncementController extends Controller
{
    public function store(Request $request, Organization $organization): JsonResponse
    {
        Gate::authorize('manage', $organization);

        $validated = $request->validate([
            'body' => ['required', 'string', 'max:500'],
        ]);

        $announcement = new OrganizationAnnouncement(['body' => trim($validated['body'])]);
        $announcement->author()->associate($request->user());
        $organization->announcements()->save($announcement);

        return response()->json([
            'data' => [
                'id' => (string) $announcement->id,
                'body' => $announcement->body,
                'date' => $announcement->created_at->toIso8601String(),
            ],
        ], 201);
    }

    public function destroy(Organization $organization, OrganizationAnnouncement $announcement): Response
    {
        Gate::authorize('manage', $organization);

        $announcement->delete();

        return response()->noContent();
    }
}
