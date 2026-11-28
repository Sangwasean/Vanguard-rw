<?php

namespace App\Http\Controllers;

use App\Http\Requests\SubmitContactMessageRequest;
use App\Http\Resources\ContactMessageResource;
use App\Models\ContactMessage;
use App\Notifications\ContactMessageReceived;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Notification;

class ContactMessageController extends Controller
{
    /**
     * Store a public contact form message and email it to the support inbox.
     */
    public function store(SubmitContactMessageRequest $request): JsonResponse
    {
        $contactMessage = new ContactMessage($request->safe()->except('website'));
        $contactMessage->reference = ContactMessage::newReference();
        $contactMessage->ip_hash = ContactMessage::hashIp($request->ip());
        $contactMessage->user()->associate($request->user('sanctum'));
        $contactMessage->save();

        Notification::route('mail', config('vanguard.support_email'))
            ->notify(new ContactMessageReceived($contactMessage));

        return response()->json([
            'message' => 'Your message was received.',
            'data' => ['reference' => $contactMessage->reference],
        ], 201);
    }

    /**
     * Newest contact messages for platform administrators, optionally only those not yet handled.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $messages = ContactMessage::query()
            ->when($request->boolean('unhandled'), fn ($query) => $query->whereNull('handled_at'))
            ->latest('id')
            ->paginate(25)
            ->withQueryString();

        return ContactMessageResource::collection($messages);
    }

    /**
     * Mark a message as handled once someone has replied.
     */
    public function markHandled(ContactMessage $contactMessage): ContactMessageResource
    {
        if ($contactMessage->handled_at === null) {
            $contactMessage->handled_at = now();
            $contactMessage->save();
        }

        return new ContactMessageResource($contactMessage);
    }
}
