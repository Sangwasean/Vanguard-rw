<?php

namespace App\Http\Controllers\Coach;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Requests\SaveCoachProfileRequest;
use App\Http\Resources\Coach\CoachProfileResource;
use App\Models\User;
use Illuminate\Http\Request;

/**
 * A coach's profile, visible to signed-in members once a club has added the coach to its staff. Coaches can always
 * preview their own. Emails and phone numbers are never shown.
 */
class CoachProfileController extends Controller
{
    public function show(Request $request, User $coach): CoachProfileResource
    {
        abort_unless($coach->hasRole(Role::Coach) && ($request->user()->is($coach) || $coach->isLinkedCoach()), 404);

        return $this->resource($coach);
    }

    public function update(SaveCoachProfileRequest $request): CoachProfileResource
    {
        $request->user()->coachProfile()->updateOrCreate([], $request->profile());

        return $this->resource($request->user());
    }

    private function resource(User $coach): CoachProfileResource
    {
        return new CoachProfileResource($coach->load(['coachProfile', 'coachOrganizations' => fn ($query) => $query->orderBy('name')]));
    }
}
