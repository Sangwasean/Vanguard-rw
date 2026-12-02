<?php

namespace App\Models;

use Database\Factories\EventRegistrationFactory;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * An athlete's place at an event, and the pass used to check in.
 *
 * The QR token is stored encrypted so the guardian can reopen the pass, and as a SHA-256 hash for lookup at the gate.
 */
#[Hidden(['pass_token', 'pass_token_hash'])]
class EventRegistration extends Model
{
    /** @use HasFactory<EventRegistrationFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'pass_token' => 'encrypted',
            'checked_in_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /** @return BelongsTo<AthleteProfile, $this> */
    public function athleteProfile(): BelongsTo
    {
        return $this->belongsTo(AthleteProfile::class);
    }

    /** @return BelongsTo<User, $this> */
    public function registeredBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'registered_by');
    }

    public static function hashToken(string $token): string
    {
        return hash('sha256', $token);
    }

    public function isCheckedIn(): bool
    {
        return $this->checked_in_at !== null;
    }

    /**
     * The athlete's age on the day the event starts, which is what age brackets are judged by.
     */
    public function athleteAgeAtEvent(): int
    {
        return EventRegistration::ageOn($this->athleteProfile, $this->event);
    }

    public static function ageOn(AthleteProfile $athlete, Event $event): int
    {
        $eventDay = $event->starts_at->copy()->setTimezone(AthleteProfile::TIMEZONE)->startOfDay();
        $birthDay = $athlete->date_of_birth->copy()->shiftTimezone(AthleteProfile::TIMEZONE);

        return (int) $birthDay->diffInYears($eventDay);
    }
}
