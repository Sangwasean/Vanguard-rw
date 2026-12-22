<?php

namespace App\Services\Notifications;

use App\Enums\ContactRequestStatus;
use App\Enums\NotificationKind;
use App\Enums\Role;
use App\Enums\RosterStatus;
use App\Models\AthleteCoachNote;
use App\Models\AthleteMilestone;
use App\Models\AthleteProfile;
use App\Models\AthleteVerification;
use App\Models\CoachJoinRequest;
use App\Models\ContactRequest;
use App\Models\DevelopmentPlan;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Message;
use App\Models\Organization;
use App\Models\OrganizationRosterEntry;
use App\Models\PlayerEvaluation;
use App\Models\PlayerHighlight;
use App\Models\RecruitmentCase;
use App\Models\SavedSearch;
use App\Models\ScoutApplication;
use App\Models\Spotlight;
use App\Models\User;
use App\Notifications\AthleteClaimInvitation;
use App\Notifications\PlatformNotification;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Notification;

/**
 * Writes every platform notification. Child-safety rules for names:
 * - the athlete's own family sees the athlete's first name;
 * - anyone else sees a minor as first name plus last initial, never a date of birth;
 * - requesters only ever see a guardian's first name.
 */
class Notifier
{
    private const DASHBOARD = '/dashboard';

    private const INBOX = '/inbox';

    /** @param Collection<int, User> $recipients */
    public function milestoneMentioned(AthleteMilestone $milestone, Collection $recipients): void
    {
        $this->sendMany($recipients, new PlatformNotification(
            NotificationKind::MilestoneMention,
            'You were tagged in a milestone',
            "{$this->athleteNameForOthers($milestone->athleteProfile)} · {$milestone->title}",
            "/feed/milestones/{$milestone->id}",
            ['milestone_id' => $milestone->id],
        ));
    }

    public function eventInvited(Event $event, AthleteProfile $athlete): void
    {
        $this->send($athlete->owner, new PlatformNotification(
            NotificationKind::TrialInvite,
            "Event invitation for {$athlete->first_name}",
            "{$event->host_name} invited {$athlete->first_name} to {$event->title}.",
            "/events/{$event->id}",
            ['event_id' => $event->id],
        ));
    }

    public function eventInvitationAnswered(Event $event, AthleteProfile $athlete, bool $accepted): void
    {
        $decision = $accepted ? 'accepted' : 'declined';
        $name = $this->athleteNameForOthers($athlete);
        $this->send($event->organizer, new PlatformNotification(
            NotificationKind::TrialResponse,
            "Event invitation {$decision}",
            "The invitation for {$name} to {$event->title} was {$decision}.",
            "/events/{$event->id}",
            ['event_id' => $event->id],
        ));
    }

    public function contactRequestReceived(ContactRequest $request): void
    {
        $athlete = $request->athleteProfile;
        $requester = $request->requester;
        $organisation = $requester->scoutApplication?->organisation;
        $selfManaged = $request->guardian->hasRole(Role::Athlete);

        $this->send($request->guardian, new PlatformNotification(
            NotificationKind::ContactRequest,
            $selfManaged ? 'New contact request' : "New request to contact {$athlete->first_name}",
            $this->fullName($requester).($organisation ? " from {$organisation}" : '')
                .($selfManaged ? ' wants to message you.' : " wants to message you about {$athlete->first_name}.")
                .' You decide whether to open a conversation.',
            self::DASHBOARD,
            ['contact_request_id' => $request->id],
        ));
    }

    public function contactRequestDecided(ContactRequest $request): void
    {
        $athleteName = $this->athleteNameForOthers($request->athleteProfile);
        $approved = $request->status === ContactRequestStatus::Approved;
        $selfManaged = $request->guardian->hasRole(Role::Athlete);

        $this->send($request->requester, $approved
            ? new PlatformNotification(
                NotificationKind::RequestApproved,
                'Request approved',
                $selfManaged
                    ? "{$athleteName} approved your request. You can message them now."
                    : "{$this->firstName($request->guardian)} approved your request about {$athleteName}. You can message now, and the guardian sees every message.",
                self::INBOX,
                ['contact_request_id' => $request->id],
            )
            : new PlatformNotification(
                NotificationKind::RequestDenied,
                'Request declined',
                $selfManaged ? "{$athleteName} declined your request." : "The guardian declined your request about {$athleteName}.",
                null,
                ['contact_request_id' => $request->id],
            ));
    }

    /**
     * New chat messages collapse: the recipient gets one unread notification per conversation, not one per message.
     */
    public function messageSent(Message $message): void
    {
        $conversation = $message->conversation;
        $recipient = $conversation->requester_id === $message->sender_id ? $conversation->guardian : $conversation->requester;
        $recipientIsGuardian = $recipient->id === $conversation->guardian_id;
        $lastRead = $recipientIsGuardian ? $conversation->guardian_last_read_at : $conversation->requester_last_read_at;

        // Messages written while the recipient already had the conversation open (or seeded on approval) need no alert.
        if ($lastRead && $lastRead->greaterThanOrEqualTo($message->created_at)) {
            return;
        }

        $athlete = $conversation->athleteProfile;
        $athleteName = $recipientIsGuardian ? $athlete->first_name : $this->athleteNameForOthers($athlete);
        $senderName = $recipientIsGuardian ? $this->fullName($message->sender) : $this->firstName($message->sender);

        if ($message->isTrialInvite()) {
            $this->send($recipient, new PlatformNotification(
                NotificationKind::TrialInvite,
                "Trial invite for {$athleteName}",
                "{$senderName} invited {$athleteName} to {$message->trial_event_title}"
                    .($message->trial_venue ? " at {$message->trial_venue}" : '').'.',
                self::INBOX,
                ['conversation_id' => $conversation->id],
            ));

            return;
        }

        if ($this->hasUnread($recipient, NotificationKind::NewMessage, 'conversation_id', $conversation->id)) {
            return;
        }

        $this->send($recipient, new PlatformNotification(
            NotificationKind::NewMessage,
            "New message about {$athleteName}",
            "{$senderName} sent you a message.",
            self::INBOX,
            ['conversation_id' => $conversation->id],
        ));
    }

    public function trialAnswered(Message $message): void
    {
        $conversation = $message->conversation;
        $accepted = $message->trial_response === Message::TRIAL_ACCEPTED;

        $this->send($conversation->requester, new PlatformNotification(
            NotificationKind::TrialResponse,
            $accepted ? 'Trial invite accepted' : 'Trial invite declined',
            "{$this->firstName($conversation->guardian)} ".($accepted ? 'accepted' : 'declined')
                ." your invite to {$message->trial_event_title} for {$this->athleteNameForOthers($conversation->athleteProfile)}.",
            self::INBOX,
            ['conversation_id' => $conversation->id],
        ));
    }

    public function rosterEntryCreated(OrganizationRosterEntry $entry): void
    {
        $organization = $entry->organization;
        $athlete = $entry->athleteProfile;

        if ($entry->isGuardianRequest()) {
            $applicant = $this->athleteNameForOthers($athlete);
            if (! $entry->invitedBy?->hasRole(Role::Athlete)) {
                $applicant .= "'s guardian";
            }
            $this->sendMany($organization->admins, new PlatformNotification(
                NotificationKind::RosterRequest,
                'New request to join your roster',
                "{$applicant} asked to join {$organization->name}.",
                self::DASHBOARD,
                ['roster_entry_id' => $entry->id],
            ));

            return;
        }

        $this->send($athlete->owner, new PlatformNotification(
            NotificationKind::RosterInvite,
            "{$organization->name} invited {$athlete->first_name}",
            "{$organization->name} wants to list {$athlete->first_name} on its roster. Nothing is shown until you accept.",
            self::DASHBOARD,
            ['roster_entry_id' => $entry->id],
        ));
    }

    /**
     * The side that did not start the roster request hears the answer.
     */
    public function rosterEntryAnswered(OrganizationRosterEntry $entry): void
    {
        if (! in_array($entry->status, [RosterStatus::Confirmed, RosterStatus::Declined], true)) {
            return;
        }

        $organization = $entry->organization;
        $athlete = $entry->athleteProfile;
        $confirmed = $entry->status === RosterStatus::Confirmed;
        $kind = $confirmed ? NotificationKind::RosterConfirm : NotificationKind::RosterDeclined;

        if ($entry->isGuardianRequest()) {
            $this->send($athlete->owner, new PlatformNotification(
                $kind,
                $confirmed ? "{$athlete->first_name} joined {$organization->name}" : "{$organization->name} declined the request",
                $confirmed
                    ? "{$organization->name} accepted {$athlete->first_name} onto its roster."
                    : "{$organization->name} did not add {$athlete->first_name} to its roster.",
                "/orgs/{$organization->slug}",
                ['roster_entry_id' => $entry->id],
            ));

            return;
        }

        $recipient = $this->athleteNameForOthers($athlete);
        if (! $athlete->owner?->hasRole(Role::Athlete)) {
            $recipient .= "'s guardian";
        }
        $this->sendMany($organization->admins, new PlatformNotification(
            $kind,
            $confirmed ? 'Roster invitation accepted' : 'Roster invitation declined',
            "{$recipient} ".($confirmed ? 'accepted' : 'declined')." the invite to {$organization->name}.",
            self::DASHBOARD,
            ['roster_entry_id' => $entry->id],
        ));
    }

    public function registrationCreated(EventRegistration $registration): void
    {
        $event = $registration->event;
        $athlete = $registration->athleteProfile;

        $this->send($registration->registeredBy, new PlatformNotification(
            NotificationKind::RegistrationConfirmed,
            "{$athlete->first_name} is registered",
            "{$event->title}. Show the QR pass (code {$registration->pass_code}) at the gate.",
            '/me/passes',
            ['event_id' => $event->id],
        ));

        $organizer = $event->organizer;
        $registered = $event->registrations()->count();

        if ($registered >= $event->capacity) {
            $this->send($organizer, new PlatformNotification(
                NotificationKind::EventFull,
                "{$event->title} is full",
                "All {$event->capacity} spots are taken.",
                "/events/{$event->id}",
                ['event_id' => $event->id],
            ));

            return;
        }

        if ($this->hasUnread($organizer, NotificationKind::RegistrationNew, 'event_id', $event->id)) {
            return;
        }

        $this->send($organizer, new PlatformNotification(
            NotificationKind::RegistrationNew,
            'New registrations',
            "{$event->title} now has {$registered} of {$event->capacity} spots taken.",
            "/events/{$event->id}",
            ['event_id' => $event->id],
        ));
    }

    public function scoutApplicationSubmitted(ScoutApplication $application): void
    {
        $this->sendMany($this->superAdmins(), new PlatformNotification(
            NotificationKind::ScoutApproval,
            'Scout waiting for approval',
            "{$this->fullName($application->user)} ({$application->organisation}) applied to search athletes.",
            '/admin/scouts',
            ['scout_application_id' => $application->id],
        ));
    }

    public function scoutApplicationDecided(ScoutApplication $application): void
    {
        $approved = $application->isApproved();

        $this->send($application->user, new PlatformNotification(
            $approved ? NotificationKind::ScoutApproved : NotificationKind::ScoutRejected,
            $approved ? 'Your scout account is approved' : 'Your scout application was not approved',
            $approved
                ? 'You can now search athletes, request contact and send trial invites.'
                : 'Open your application to see the reason and apply again.',
            $approved ? '/scout' : '/scout/apply',
            ['scout_application_id' => $application->id],
        ));
    }

    public function verificationSubmitted(AthleteVerification $verification): void
    {
        $this->sendMany($this->superAdmins(), new PlatformNotification(
            NotificationKind::IdQueue,
            'New ID check waiting',
            "A document for {$this->athleteNameForOthers($verification->athleteProfile)} needs review.",
            '/admin/verifications',
            ['verification_id' => $verification->id],
        ));
    }

    public function verificationDecided(AthleteVerification $verification): void
    {
        $athlete = $verification->athleteProfile;
        $approved = $verification->status->value === 'APPROVED';

        $this->send($athlete->owner, new PlatformNotification(
            $approved ? NotificationKind::VerificationApproved : NotificationKind::VerificationRejected,
            $approved ? "{$athlete->first_name}'s ID is verified" : "{$athlete->first_name}'s ID check was not approved",
            $approved
                ? 'The verified badge now shows on the portfolio.'
                : 'Open the portfolio to see the reason and upload a new document.',
            "/athletes/{$athlete->slug}",
            ['verification_id' => $verification->id],
        ));
    }

    /**
     * A registrar entered an athlete: ask the family to confirm. People without an account get an invitation email.
     */
    public function athleteClaimCreated(AthleteProfile $athlete): void
    {
        $organization = $athlete->managingOrganization?->name ?? 'A club';
        $recipient = $athlete->owner ?? User::query()
            ->whereRaw('lower(email) = ?', [$athlete->owner_email])
            ->whereNotNull('email_verified_at')
            ->first();

        if (! $recipient) {
            if ($athlete->owner_email) {
                Notification::route('mail', $athlete->owner_email)->notify(new AthleteClaimInvitation($athlete));
            }

            return;
        }

        $this->send($recipient, new PlatformNotification(
            NotificationKind::AthleteClaim,
            "{$organization} added {$athlete->first_name}",
            "{$organization} entered {$athlete->first_name}'s details on Vanguard. Check them and confirm before the profile can be published.",
            self::DASHBOARD,
            ['athlete_profile_id' => $athlete->id],
        ));
    }

    public function coachAppointed(User $coach, Organization $organization): void
    {
        $this->send($coach, new PlatformNotification(
            NotificationKind::CoachAppointed,
            "You are now a coach at {$organization->name}",
            "You can follow {$organization->name}'s athletes and keep notes for their families.",
            '/coach',
            ['organization_id' => $organization->id],
        ));
    }

    /**
     * Tell the family a coach wrote about their athlete. The note itself stays on the portfolio.
     */
    public function coachNoteAdded(AthleteCoachNote $note): void
    {
        $athlete = $note->athleteProfile;

        $this->send($athlete->owner, new PlatformNotification(
            NotificationKind::CoachNote,
            "New coach note for {$athlete->first_name}",
            "{$this->fullName($note->author)} ({$note->organization->name}) added a note to {$athlete->first_name}'s profile.",
            "/athletes/{$athlete->slug}#coach-notes",
            ['athlete_profile_id' => $athlete->id, 'coach_note_id' => $note->id],
        ));
    }

    public function playerEvaluated(PlayerEvaluation $evaluation): void
    {
        $athlete = $evaluation->athleteProfile;

        $this->send($athlete->owner, new PlatformNotification(
            NotificationKind::PlayerEvaluated,
            "New evaluation for {$athlete->first_name}",
            "{$this->fullName($evaluation->author)} ({$evaluation->organization->name}) evaluated {$athlete->first_name}: {$evaluation->overall} out of 10.",
            "/athletes/{$athlete->slug}#evaluations",
            ['athlete_profile_id' => $athlete->id, 'player_evaluation_id' => $evaluation->id],
        ));
    }

    public function spotlightNeedsApproval(Spotlight $spotlight): void
    {
        $athlete = $spotlight->athleteProfile;

        $this->send($athlete->owner, new PlatformNotification(
            NotificationKind::SpotlightApproval,
            "{$athlete->first_name} was picked for {$spotlight->category->label()}",
            "Approve it to show {$athlete->first_name} on the public spotlight page, with their last initial only. Nothing is shown until you approve.",
            '/me/spotlights',
            ['spotlight_id' => $spotlight->id],
        ));
    }

    public function spotlightPublished(Spotlight $spotlight): void
    {
        $athlete = $spotlight->athleteProfile;

        $this->send($athlete->owner, new PlatformNotification(
            NotificationKind::SpotlightPublished,
            "{$athlete->first_name} is in the spotlight",
            "{$athlete->first_name} is featured in {$spotlight->category->label()}. You can take it down at any time.",
            '/me/spotlights',
            ['spotlight_id' => $spotlight->id],
        ));
    }

    public function developmentPlanCreated(DevelopmentPlan $plan): void
    {
        $athlete = $plan->athleteProfile;

        $this->send($athlete->owner, new PlatformNotification(
            NotificationKind::DevelopmentPlan,
            "New development plan for {$athlete->first_name}",
            "{$this->fullName($plan->author)} ({$plan->organization->name}) set a plan: {$plan->title}.",
            "/athletes/{$athlete->slug}/development",
            ['athlete_profile_id' => $athlete->id, 'development_plan_id' => $plan->id],
        ));
    }

    public function highlightAwaitingApproval(PlayerHighlight $highlight): void
    {
        $athlete = $highlight->athleteProfile;

        $this->send($athlete->owner, new PlatformNotification(
            NotificationKind::HighlightApproval,
            "New video for {$athlete->first_name} to approve",
            "{$this->fullName($highlight->addedBy)} added \"{$highlight->title}\". It shows on the portfolio only after you approve it.",
            "/athletes/{$athlete->slug}#highlights",
            ['athlete_profile_id' => $athlete->id, 'player_highlight_id' => $highlight->id],
        ));
    }

    public function savedSearchMatched(SavedSearch $search, int $count): void
    {
        $this->send($search->user, new PlatformNotification(
            NotificationKind::SavedSearchMatches,
            $count === 1 ? "1 new athlete for \"{$search->name}\"" : "{$count} new athletes for \"{$search->name}\"",
            'Newly published portfolios match your saved search.',
            '/scout?saved='.$search->id,
            ['saved_search_id' => $search->id],
        ));
    }

    public function coachJoinRequested(CoachJoinRequest $request): void
    {
        $organization = $request->organization;

        $this->sendMany($organization->admins, new PlatformNotification(
            NotificationKind::CoachRequest,
            "New coach request for {$organization->name}",
            "{$this->fullName($request->coach)} asked to join {$organization->name} as a coach.",
            self::DASHBOARD,
            ['coach_join_request_id' => $request->id],
        ));
    }

    public function coachJoinDeclined(CoachJoinRequest $request): void
    {
        $organization = $request->organization;

        $this->send($request->coach, new PlatformNotification(
            NotificationKind::CoachRequestDeclined,
            "{$organization->name} declined your coach request",
            "You can ask another club, or ask {$organization->name} again in ".CoachJoinRequest::ASK_AGAIN_AFTER_DECLINE_DAYS.' days.',
            '/coach',
            ['coach_join_request_id' => $request->id],
        ));
    }

    /** A scout's follow-up date for an athlete in their pipeline has arrived. */
    public function recruitmentFollowUpDue(RecruitmentCase $case): void
    {
        $athlete = $case->athleteProfile;
        $note = $case->follow_up_note ? " {$case->follow_up_note}." : '';

        $recipient = $case->assignee?->canViewTalent() ? $case->assignee : $case->scout;
        $this->send($recipient, new PlatformNotification(
            NotificationKind::RecruitmentFollowUp,
            "Follow up on {$athlete->first_name}",
            "{$athlete->first_name} is at \"{$case->stage->label()}\" in your pipeline.{$note}",
            '/scout/pipeline?case='.$case->id,
            ['recruitment_case_id' => $case->id],
        ));
    }

    private function send(?User $recipient, PlatformNotification $notification): void
    {
        $recipient?->notify($notification);
    }

    /**
     * @param  Collection<int, User>  $recipients
     */
    private function sendMany(Collection $recipients, PlatformNotification $notification): void
    {
        if ($recipients->isNotEmpty()) {
            Notification::send($recipients, $notification);
        }
    }

    /** @return Collection<int, User> */
    private function superAdmins(): Collection
    {
        return User::query()->where('account_type', Role::SuperAdmin->value)->get();
    }

    private function hasUnread(User $recipient, NotificationKind $kind, string $subjectKey, int $subjectId): bool
    {
        return $recipient->unreadNotifications()
            ->where('type', PlatformNotification::class)
            ->latest()
            ->limit(50)
            ->get()
            ->contains(fn (DatabaseNotification $notification): bool => ($notification->data['kind'] ?? null) === $kind->value
                && ($notification->data['subject'][$subjectKey] ?? null) === $subjectId);
    }

    private function athleteNameForOthers(AthleteProfile $athlete): string
    {
        return $athlete->isMinor()
            ? $athlete->first_name.' '.mb_substr($athlete->last_name, 0, 1).'.'
            : "{$athlete->first_name} {$athlete->last_name}";
    }

    private function firstName(User $user): string
    {
        return $user->first_name ?: ($user->hasRole(Role::Athlete) ? 'The athlete' : 'The guardian');
    }

    private function fullName(User $user): string
    {
        return trim("{$user->first_name} {$user->last_name}") ?: 'A Vanguard user';
    }
}
