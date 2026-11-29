<?php

namespace App\Http\Controllers;

use App\Enums\ScoutApplicationStatus;
use App\Exceptions\ScoutApplicationLockedException;
use App\Http\Requests\SubmitScoutApplicationRequest;
use App\Http\Resources\ScoutApplicationResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * A scout's own vetting application.
 */
class ScoutApplicationController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $application = $request->user()->scoutApplication;

        return response()->json([
            'data' => $application ? new ScoutApplicationResource($application) : null,
        ])->header('Cache-Control', 'private, no-store');
    }

    /**
     * Submit a first application, edit a pending one, or resubmit after a rejection.
     */
    public function update(SubmitScoutApplicationRequest $request): JsonResponse
    {
        $user = $request->user();
        $application = $user->scoutApplication;

        if ($application?->isApproved()) {
            throw new ScoutApplicationLockedException('Your scout application is already approved.');
        }

        $application ??= $user->scoutApplication()->make();
        $application->fill($request->validated());
        $application->status = ScoutApplicationStatus::Pending;
        $application->rejection_reason = null;
        $application->reviewed_by = null;
        $application->reviewed_at = null;
        $application->save();

        return (new ScoutApplicationResource($application))
            ->response()
            ->setStatusCode($application->wasRecentlyCreated ? 201 : 200)
            ->header('Cache-Control', 'private, no-store');
    }
}
