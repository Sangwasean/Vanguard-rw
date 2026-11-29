<?php

namespace App\Policies;

use App\Models\Conversation;
use App\Models\Message;
use App\Models\User;

class ConversationPolicy
{
    public function view(User $user, Conversation $conversation): bool
    {
        return $conversation->hasParticipant($user);
    }

    /**
     * The requester must still be allowed to view talent; losing scout approval silences them immediately.
     */
    public function sendMessage(User $user, Conversation $conversation): bool
    {
        if (! $conversation->hasParticipant($user)) {
            return false;
        }

        return $conversation->isGuardian($user) || $user->canViewTalent();
    }

    /**
     * Only the requester sends trial invites; the guardian answers them.
     */
    public function sendTrialInvite(User $user, Conversation $conversation): bool
    {
        return $conversation->requester_id === $user->id && $user->canViewTalent();
    }

    public function respondToTrial(User $user, Conversation $conversation, Message $message): bool
    {
        return $conversation->isGuardian($user)
            && $message->conversation_id === $conversation->id
            && $message->isTrialInvite();
    }

    public function close(User $user, Conversation $conversation): bool
    {
        return $conversation->hasParticipant($user);
    }
}
