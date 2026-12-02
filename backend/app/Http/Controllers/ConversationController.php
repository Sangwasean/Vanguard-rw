<?php

namespace App\Http\Controllers;

use App\Http\Requests\Messaging\SendMessageRequest;
use App\Http\Resources\ConversationResource;
use App\Http\Resources\MessageResource;
use App\Models\Conversation;
use App\Models\Message;
use App\Services\Messaging\MessagingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

class ConversationController extends Controller
{
    public function __construct(
        private readonly MessagingService $messagingService,
    ) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $conversations = Conversation::query()
            ->involving($request->user())
            ->with(['requester', 'guardian', 'athleteProfile', 'latestMessage'])
            ->orderByDesc('last_message_at')
            ->latest('id')
            ->limit(100)
            ->get();

        return ConversationResource::collection($conversations);
    }

    public function show(Request $request, Conversation $conversation): ConversationResource
    {
        Gate::authorize('view', $conversation);

        return new ConversationResource($conversation->load(['requester', 'guardian', 'athleteProfile', 'latestMessage']));
    }

    public function messages(Conversation $conversation): AnonymousResourceCollection
    {
        Gate::authorize('view', $conversation);

        $messages = $conversation->messages()
            ->reorder('created_at', 'desc')
            ->orderByDesc('id')
            ->limit(200)
            ->get()
            ->reverse()
            ->values();
        $messages->each->setRelation('conversation', $conversation);

        return MessageResource::collection($messages);
    }

    public function send(SendMessageRequest $request, Conversation $conversation): JsonResponse
    {
        Gate::authorize('sendMessage', $conversation);

        if ($request->hasTrialInvite()) {
            Gate::authorize('sendTrialInvite', $conversation);
        }

        $message = $this->messagingService->sendMessage($conversation, $request->user(), $request->messageContent());

        return (new MessageResource($message->setRelation('conversation', $conversation)))
            ->response()
            ->setStatusCode(201);
    }

    public function respondToTrial(Request $request, Conversation $conversation, Message $message): MessageResource
    {
        Gate::authorize('respondToTrial', [$conversation, $message]);

        $validated = $request->validate(['accepted' => ['required', 'boolean']]);
        $message->setRelation('conversation', $conversation);

        return new MessageResource($this->messagingService->respondToTrial($message, (bool) $validated['accepted']));
    }

    public function markRead(Request $request, Conversation $conversation): JsonResponse
    {
        Gate::authorize('view', $conversation);

        $this->messagingService->markRead($conversation, $request->user());

        return response()->json(['message' => 'Conversation marked as read']);
    }

    public function close(Request $request, Conversation $conversation): ConversationResource
    {
        Gate::authorize('close', $conversation);

        $this->messagingService->close($conversation, $request->user());

        return new ConversationResource($conversation->load(['requester', 'guardian', 'athleteProfile', 'latestMessage']));
    }
}
