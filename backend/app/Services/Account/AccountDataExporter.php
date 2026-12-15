<?php

namespace App\Services\Account;

use App\Models\AthleteMilestone;
use App\Models\AthleteProfile;
use App\Models\AthleteSport;
use App\Models\AthleteVerification;
use App\Models\ContactRequest;
use App\Models\Conversation;
use App\Models\EventRegistration;
use App\Models\Message;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Facades\DB;

/**
 * Builds a copy of everything Vanguard stores about one user, for the "Download your data" button.
 *
 * Secrets (password hash, tokens, QR pass tokens, stored document paths) are never included. Other people appear
 * only as the names the user already sees in the app.
 */
class AccountDataExporter
{
    /**
     * @return array<string, mixed>
     */
    public function export(User $user): array
    {
        $draft = DB::table('athlete_drafts')->where('user_id', $user->id)->value('profile');

        return [
            'exportedAt' => now()->toIso8601String(),
            'account' => [
                'id' => $user->id,
                'email' => $user->email,
                'firstName' => $user->first_name,
                'lastName' => $user->last_name,
                'phone' => $user->phone,
                'gender' => $user->gender,
                'profilePhotoUrl' => $user->avatarUrl(),
                'role' => $user->account_type?->value,
                'onboardingGoal' => $user->onboarding_goal,
                'emailVerifiedAt' => $user->email_verified_at?->toIso8601String(),
                'createdAt' => $user->created_at?->toIso8601String(),
                'notificationPreferences' => $user->notificationPreferences(),
            ],
            'athleteDraft' => $draft ? json_decode($draft, true) : null,
            'athleteProfiles' => $user->athleteProfiles()->with(['sports', 'milestones', 'verifications'])->get()
                ->map(fn (AthleteProfile $athlete): array => $this->athlete($athlete))->all(),
            'scoutApplication' => $user->scoutApplication?->only([
                'organisation', 'scout_role', 'phone', 'reference', 'reason', 'status', 'rejection_reason', 'reviewed_at', 'created_at',
            ]),
            'organizationsYouManage' => Organization::query()
                ->whereHas('admins', fn ($query) => $query->whereKey($user->id))
                ->get(['id', 'slug', 'name'])
                ->toArray(),
            'contactRequestsSent' => ContactRequest::query()->where('requester_id', $user->id)->with('athleteProfile')->get()
                ->map(fn (ContactRequest $request): array => $this->contactRequest($request))->all(),
            'contactRequestsReceived' => ContactRequest::query()->where('guardian_id', $user->id)->with(['athleteProfile', 'requester'])->get()
                ->map(fn (ContactRequest $request): array => $this->contactRequest($request) + [
                    'from' => trim("{$request->requester->first_name} {$request->requester->last_name}"),
                ])->all(),
            'conversations' => Conversation::query()->involving($user)->with(['messages', 'athleteProfile'])->get()
                ->map(fn (Conversation $conversation): array => [
                    'id' => $conversation->id,
                    'athlete' => $conversation->athleteProfile?->first_name,
                    'closedAt' => $conversation->closed_at?->toIso8601String(),
                    'messages' => $conversation->messages->map(fn (Message $message): array => [
                        'fromYou' => $message->sender_id === $user->id,
                        'body' => $message->body,
                        'trialInvite' => $message->trial_event_title,
                        'trialResponse' => $message->trial_response,
                        'sentAt' => $message->created_at?->toIso8601String(),
                    ])->all(),
                ])->all(),
            'eventRegistrations' => EventRegistration::query()->where('registered_by', $user->id)->with(['event', 'athleteProfile'])->get()
                ->map(fn (EventRegistration $registration): array => [
                    'event' => $registration->event?->title,
                    'startsAt' => $registration->event?->starts_at?->toIso8601String(),
                    'athlete' => $registration->athleteProfile?->first_name,
                    'passCode' => $registration->pass_code,
                    'checkedInAt' => $registration->checked_in_at?->toIso8601String(),
                    'registeredAt' => $registration->created_at?->toIso8601String(),
                ])->all(),
            'notifications' => $user->notifications()->get()
                ->map(fn (DatabaseNotification $notification): array => [
                    'title' => $notification->data['title'] ?? null,
                    'body' => $notification->data['body'] ?? null,
                    'createdAt' => $notification->created_at?->toIso8601String(),
                    'readAt' => $notification->read_at?->toIso8601String(),
                ])->all(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function athlete(AthleteProfile $athlete): array
    {
        return [
            'slug' => $athlete->slug,
            'firstName' => $athlete->first_name,
            'lastName' => $athlete->last_name,
            'dateOfBirth' => $athlete->date_of_birth?->toDateString(),
            'gender' => $athlete->gender,
            'location' => $athlete->only(['province', 'district', 'sector', 'cell', 'village']),
            'bio' => $athlete->bio,
            'heightCm' => $athlete->height_cm,
            'weightKg' => $athlete->weight_kg,
            'guardianRelationship' => $athlete->guardian_relationship,
            'publishedAt' => $athlete->published_at?->toIso8601String(),
            'verifiedAt' => $athlete->verified_at?->toIso8601String(),
            'sports' => $athlete->sports->map(fn (AthleteSport $sport): array => $sport->only([
                'sport', 'is_primary', 'position', 'dominant_side', 'years_playing', 'style',
            ]))->all(),
            'milestones' => $athlete->milestones->map(fn (AthleteMilestone $milestone): array => [
                'title' => $milestone->title,
                'sport' => $milestone->sport,
                'achievedOn' => $milestone->achieved_on?->toDateString(),
                'source' => $milestone->source,
            ])->all(),
            'idChecks' => $athlete->verifications->map(fn (AthleteVerification $verification): array => [
                'documentType' => $verification->document_type?->value,
                'status' => $verification->status?->value,
                'submittedAt' => $verification->created_at?->toIso8601String(),
                'reviewedAt' => $verification->reviewed_at?->toIso8601String(),
            ])->all(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function contactRequest(ContactRequest $request): array
    {
        return [
            'athlete' => $request->athleteProfile?->first_name,
            'message' => $request->message,
            'trialInvite' => $request->trial_event_title,
            'status' => $request->status?->value,
            'sentAt' => $request->created_at?->toIso8601String(),
            'decidedAt' => $request->decided_at?->toIso8601String(),
        ];
    }
}
