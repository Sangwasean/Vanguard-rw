<?php

namespace App\Models;

use Database\Factories\ConversationFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * A guardian-approved thread between a talent viewer and the athlete's guardian.
 */
class Conversation extends Model
{
    /** @use HasFactory<ConversationFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'requester_last_read_at' => 'datetime',
            'guardian_last_read_at' => 'datetime',
            'last_message_at' => 'datetime',
            'closed_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<ContactRequest, $this> */
    public function contactRequest(): BelongsTo
    {
        return $this->belongsTo(ContactRequest::class);
    }

    /** @return BelongsTo<AthleteProfile, $this> */
    public function athleteProfile(): BelongsTo
    {
        return $this->belongsTo(AthleteProfile::class);
    }

    /** @return BelongsTo<User, $this> */
    public function requester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requester_id');
    }

    /** @return BelongsTo<User, $this> */
    public function guardian(): BelongsTo
    {
        return $this->belongsTo(User::class, 'guardian_id');
    }

    /** @return HasMany<Message, $this> */
    public function messages(): HasMany
    {
        return $this->hasMany(Message::class)->orderBy('id');
    }

    /** @return HasOne<Message, $this> */
    public function latestMessage(): HasOne
    {
        return $this->hasOne(Message::class)->ofMany(['created_at' => 'max', 'id' => 'max']);
    }

    /**
     * @param  Builder<Conversation>  $query
     */
    public function scopeInvolving(Builder $query, User $user): void
    {
        $query->where(fn (Builder $query) => $query->where('requester_id', $user->id)->orWhere('guardian_id', $user->id));
    }

    public function hasParticipant(User $user): bool
    {
        return $this->requester_id === $user->id || $this->guardian_id === $user->id;
    }

    public function isGuardian(User $user): bool
    {
        return $this->guardian_id === $user->id;
    }

    public function isClosed(): bool
    {
        return $this->closed_at !== null;
    }

    /**
     * Messages from the other participant that arrived after this user last opened the thread.
     */
    public function unreadCountFor(User $user): int
    {
        $lastReadAt = $this->isGuardian($user) ? $this->guardian_last_read_at : $this->requester_last_read_at;

        return $this->messages()
            ->where('sender_id', '!=', $user->id)
            ->when($lastReadAt, fn (Builder $query) => $query->where('created_at', '>', $lastReadAt))
            ->count();
    }
}
