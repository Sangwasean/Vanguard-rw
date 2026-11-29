<?php

namespace App\Http\Controllers\Scout;

use App\Enums\ContactRequestStatus;
use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Requests\SaveScoutProfileRequest;
use App\Http\Resources\ScoutProfileResource;
use App\Models\ContactRequest;
use App\Models\User;
use Illuminate\Http\Request;

/**
 * Approved scouts have a profile that any signed-in member can open, so a family can see who is asking to contact
 * their child before they answer. Phone numbers and references stay with administrators.
 */
class ScoutProfileController extends Controller
{
    public function show(Request $request, User $scout): ScoutProfileResource
    {
        $isSelf = $request->user()->is($scout);
        abort_unless($scout->hasRole(Role::Scout) && ($scout->isApprovedScout() || ($isSelf && $scout->scoutApplication)), 404);

        return $this->resource($scout);
    }

    public function update(SaveScoutProfileRequest $request): ScoutProfileResource
    {
        $request->user()->scoutApplication->update($request->validated());

        return $this->resource($request->user());
    }

    private function resource(User $scout): ScoutProfileResource
    {
        $scout->load('scoutApplication');
        $scout->setAttribute('approved_contact_requests_count', ContactRequest::query()
            ->where('requester_id', $scout->id)
            ->where('status', ContactRequestStatus::Approved)
            ->count());

        return new ScoutProfileResource($scout);
    }
}
