<?php

namespace App\Services\Events;

use App\Exceptions\EventRegistrationException;
use App\Models\AthleteProfile;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class EventRegistrationService
{
    /**
     * Pass codes avoid characters that are easy to misread at a gate (0/O, 1/I/L).
     */
    private const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

    /**
     * The QR payload: the event id lets the scanner reject a pass for another event, the random part is unguessable.
     */
    public static function makeToken(int $eventId): string
    {
        return "VANGUARD.{$eventId}.".bin2hex(random_bytes(24));
    }

    /**
     * Registers an athlete and issues the pass. The event row is locked so two guardians cannot take the last spot.
     */
    public function register(User $guardian, Event $event, AthleteProfile $athlete): EventRegistration
    {
        return DB::transaction(function () use ($guardian, $event, $athlete): EventRegistration {
            $event = Event::query()->lockForUpdate()->findOrFail($event->id);

            if (! $event->acceptsRegistrations()) {
                throw EventRegistrationException::closed();
            }

            if ($event->registrations()->where('athlete_profile_id', $athlete->id)->exists()) {
                throw EventRegistrationException::alreadyRegistered();
            }

            $age = EventRegistration::ageOn($athlete, $event);
            if ($age < $event->min_age || $age > $event->max_age) {
                throw EventRegistrationException::outsideAgeRange($age, $event->min_age, $event->max_age);
            }

            if ($event->gender !== null && $event->gender !== $athlete->gender) {
                throw EventRegistrationException::wrongCategory();
            }

            if ($event->registrations()->count() >= $event->capacity) {
                throw EventRegistrationException::full();
            }

            $token = self::makeToken($event->id);

            $registration = new EventRegistration;
            $registration->event()->associate($event);
            $registration->athleteProfile()->associate($athlete);
            $registration->registeredBy()->associate($guardian);
            $registration->pass_token = $token;
            $registration->pass_token_hash = EventRegistration::hashToken($token);
            $registration->pass_code = $this->uniqueCode($event);
            $registration->save();

            return $registration->setRelation('event', $event)->setRelation('athleteProfile', $athlete);
        });
    }

    public function cancel(EventRegistration $registration): void
    {
        if ($registration->isCheckedIn() || ! $registration->event->starts_at->isFuture()) {
            throw EventRegistrationException::notCancellable();
        }

        $registration->delete();
    }

    /**
     * Marks a pass as used. Checking in twice keeps the first arrival time.
     */
    public function checkIn(EventRegistration $registration, User $staff, string $method, ?Carbon $at = null): bool
    {
        if ($registration->isCheckedIn()) {
            return false;
        }

        $registration->forceFill([
            'checked_in_at' => $at ?? now(),
            'checked_in_by' => $staff->id,
            'check_in_method' => $method,
        ])->save();

        return true;
    }

    private function uniqueCode(Event $event): string
    {
        do {
            $code = '';
            for ($i = 0; $i < 6; $i++) {
                $code .= self::CODE_ALPHABET[random_int(0, strlen(self::CODE_ALPHABET) - 1)];
            }
        } while ($event->registrations()->where('pass_code', $code)->exists());

        return $code;
    }
}
