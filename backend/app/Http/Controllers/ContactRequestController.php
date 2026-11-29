<?php

namespace App\Http\Controllers;

use App\Http\Requests\Messaging\SendContactRequestRequest;
use App\Http\Resources\ContactRequestResource;
use App\Models\AthleteProfile;
use App\Models\ContactRequest;
use App\Services\Messaging\MessagingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class ContactRequestController extends Controller
{
    private const RELATIONS = ['athleteProfile.sports', 'athleteProfile.milestones', 'requester', 'guardian', 'conversation'];

    public function __construct(
        private readonly MessagingService $messagingService,
    ) {}

    /**
     * Requests the user received as a guardian (default) or sent as a scout, coach or club.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $validated = $request->validate([
            'box' => ['nullable', Rule::in(['received', 'sent'])],
        ]);
        $column = ($validated['box'] ?? 'received') === 'sent' ? 'requester_id' : 'guardian_id';

        $contactRequests = ContactRequest::query()
            ->where($column, $request->user()->id)
            ->with(self::RELATIONS)
            ->orderByRaw("case when status = 'PENDING' then 0 else 1 end")
            ->latest('id')
            ->limit(100)
            ->get();

        return ContactRequestResource::collection($contactRequests);
    }

    public function store(SendContactRequestRequest $request, AthleteProfile $athlete): JsonResponse
    {
        Gate::authorize('create', [ContactRequest::class, $athlete]);

        $contactRequest = $this->messagingService->requestContact($request->user(), $athlete, $request->validated());

        return (new ContactRequestResource($contactRequest->load(self::RELATIONS)))
            ->response()
            ->setStatusCode(201);
    }

    public function decide(Request $request, ContactRequest $contactRequest): ContactRequestResource
    {
        Gate::authorize('decide', $contactRequest);

        $validated = $request->validate([
            'decision' => ['required', Rule::in(['approve', 'deny'])],
        ]);

        $decided = $validated['decision'] === 'approve'
            ? $this->messagingService->approve($contactRequest)
            : $this->messagingService->deny($contactRequest);

        return new ContactRequestResource($decided->load(self::RELATIONS));
    }
}
