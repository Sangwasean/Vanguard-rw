<?php

namespace App\Http\Controllers;

use App\Enums\VerificationDocumentType;
use App\Http\Requests\SubmitAthleteVerificationRequest;
use App\Http\Resources\AthleteVerificationResource;
use App\Models\AthleteProfile;
use App\Services\Athletes\AthleteVerificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

/**
 * Owner-facing: submit an ID document for an athlete and follow its review.
 */
class AthleteVerificationController extends Controller
{
    public function __construct(
        private readonly AthleteVerificationService $verificationService,
    ) {}

    public function index(AthleteProfile $athlete): AnonymousResourceCollection
    {
        Gate::authorize('update', $athlete);

        return AthleteVerificationResource::collection(
            $athlete->verifications()->latest('id')->get()
        );
    }

    public function store(SubmitAthleteVerificationRequest $request, AthleteProfile $athlete): JsonResponse
    {
        $verification = $this->verificationService->submit(
            $athlete,
            $request->user(),
            VerificationDocumentType::from($request->validated('document_type')),
            $request->file('document'),
        );

        return (new AthleteVerificationResource($verification))
            ->response()
            ->setStatusCode(201)
            ->header('Cache-Control', 'private, no-store');
    }
}
