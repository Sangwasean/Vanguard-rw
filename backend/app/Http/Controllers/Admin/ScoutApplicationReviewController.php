<?php

namespace App\Http\Controllers\Admin;

use App\Enums\ScoutApplicationStatus;
use App\Exceptions\ScoutApplicationLockedException;
use App\Http\Controllers\Controller;
use App\Http\Resources\ScoutApplicationResource;
use App\Models\ScoutApplication;
use App\Services\Notifications\Notifier;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

/**
 * The administrator queue for vetting scouts.
 */
class ScoutApplicationReviewController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $validated = $request->validate([
            'status' => ['nullable', Rule::enum(ScoutApplicationStatus::class)],
        ]);

        $applications = ScoutApplication::query()
            ->with('user')
            ->where('status', $validated['status'] ?? ScoutApplicationStatus::Pending->value)
            ->oldest('updated_at')
            ->paginate(25)
            ->withQueryString();

        return ScoutApplicationResource::collection($applications);
    }

    public function approve(Request $request, ScoutApplication $application): ScoutApplicationResource
    {
        $this->review($request, $application, ScoutApplicationStatus::Approved);

        return new ScoutApplicationResource($application->load('user'));
    }

    public function reject(Request $request, ScoutApplication $application): ScoutApplicationResource
    {
        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:5', 'max:300'],
        ]);

        $this->review($request, $application, ScoutApplicationStatus::Rejected, $validated['reason']);

        return new ScoutApplicationResource($application->load('user'));
    }

    /**
     * Only pending applications can be decided, so two administrators cannot overwrite each other's decision.
     */
    private function review(Request $request, ScoutApplication $application, ScoutApplicationStatus $decision, ?string $reason = null): void
    {
        $decided = ScoutApplication::whereKey($application->id)
            ->where('status', ScoutApplicationStatus::Pending->value)
            ->update([
                'status' => $decision->value,
                'rejection_reason' => $reason,
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
                'updated_at' => now(),
            ]);

        if ($decided === 0) {
            throw new ScoutApplicationLockedException;
        }

        $application->refresh();
        app(Notifier::class)->scoutApplicationDecided($application);
    }
}
