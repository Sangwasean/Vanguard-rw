<?php

namespace App\Http\Resources;

use App\Enums\Role;
use App\Http\Resources\Concerns\DescribesParticipants;
use App\Models\Conversation;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A conversation summary for the inbox list. Messages are loaded separately.
 *
 * @mixin Conversation
 */
class ConversationResource extends JsonResource
{
    use DescribesParticipants;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $viewer = $request->user();
        $viewerIsGuardian = $this->isGuardian($viewer);
        $recipientIsAthlete = $this->guardian->hasRole(Role::Athlete);
        $latest = $this->latestMessage;

        return [
            'id' => (string) $this->id,
            'viewerRole' => $viewerIsGuardian ? 'guardian' : 'requester',
            'with' => $viewerIsGuardian
                ? $this->requesterSummary($this->requester)
                : $this->guardianSummary($this->guardian) + ['role' => $recipientIsAthlete ? 'ATHLETE' : 'GUARDIAN', 'verified' => false],
            'recipientIsAthlete' => $recipientIsAthlete,
            'guardianName' => $this->guardianSummary($this->guardian)['name'],
            'athlete' => [
                'slug' => $this->athleteProfile->slug,
                'name' => $this->athleteDisplayName($viewerIsGuardian),
            ],
            'closed' => $this->isClosed(),
            'closedByMe' => $this->isClosed() && $this->closed_by_id === $viewer->id,
            'unread' => $this->unreadCountFor($viewer),
            'lastMessage' => $latest ? [
                'body' => $latest->body,
                'isTrial' => $latest->isTrialInvite(),
                'sentAt' => $latest->created_at->toIso8601String(),
            ] : null,
            'lastMessageAt' => $this->last_message_at?->toIso8601String(),
        ];
    }

    /**
     * Mirrors the athlete portfolio rule: requesters only see a minor's last initial.
     */
    private function athleteDisplayName(bool $viewerIsGuardian): string
    {
        $athlete = $this->athleteProfile;
        $lastName = ! $viewerIsGuardian && $athlete->isMinor()
            ? mb_substr($athlete->last_name, 0, 1).'.'
            : $athlete->last_name;

        return "{$athlete->first_name} {$lastName}";
    }
}
