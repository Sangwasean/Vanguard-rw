<?php

namespace App\Http\Controllers\Admin;

use App\Enums\VerificationStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\DecideAthleteVerificationRequest;
use App\Http\Resources\AthleteVerificationResource;
use App\Models\AthleteVerification;
use App\Services\Athletes\AthleteVerificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Platform-admin queue for athlete ID documents.
 */
class VerificationQueueController extends Controller
{
    public function __construct(
        private readonly AthleteVerificationService $verificationService,
    ) {}

    /**
     * Pending submissions, oldest first.
     */
    public function index(): AnonymousResourceCollection
    {
        $pending = AthleteVerification::query()
            ->where('status', VerificationStatus::Pending)
            ->with('athleteProfile.owner')
            ->oldest('id')
            ->paginate(25);

        return AthleteVerificationResource::collection($pending);
    }

    public function document(Request $request, AthleteVerification $verification): StreamedResponse
    {
        return $this->verificationService->stream($verification, $request->user(), $request->ip());
    }

    public function decide(DecideAthleteVerificationRequest $request, AthleteVerification $verification): JsonResponse
    {
        $validated = $request->validated();

        $decided = $validated['decision'] === 'approve'
            ? $this->verificationService->approve($verification, $request->user(), $validated['document_date_of_birth'])
            : $this->verificationService->reject($verification, $request->user(), $validated['document_date_of_birth'] ?? null, $validated['reason']);

        $decided->load('athleteProfile.owner');

        return (new AthleteVerificationResource($decided))
            ->response()
            ->header('Cache-Control', 'private, no-store');
    }
}
