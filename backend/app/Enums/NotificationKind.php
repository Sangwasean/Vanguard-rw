<?php

namespace App\Enums;

/**
 * What a notification is about. Values match the NotifKind union in frontend/src/lib/notifications.ts.
 */
enum NotificationKind: string
{
    case ContactRequest = 'CONTACT_REQUEST';
    case RequestApproved = 'REQUEST_APPROVED';
    case RequestDenied = 'REQUEST_DENIED';
    case TrialInvite = 'TRIAL_INVITE';
    case TrialResponse = 'TRIAL_RESPONSE';
    case RosterInvite = 'ROSTER_INVITE';
    case RosterRequest = 'ROSTER_REQUEST';
    case RosterConfirm = 'ROSTER_CONFIRM';
    case RosterDeclined = 'ROSTER_DECLINED';
    case RegistrationConfirmed = 'REGISTRATION_CONFIRMED';
    case RegistrationNew = 'REGISTRATION_NEW';
    case EventFull = 'EVENT_FULL';
    case NewMessage = 'NEW_MESSAGE';
    case VerificationApproved = 'VERIFICATION_APPROVED';
    case VerificationRejected = 'VERIFICATION_REJECTED';
    case ScoutApproved = 'SCOUT_APPROVED';
    case ScoutRejected = 'SCOUT_REJECTED';
    case IdQueue = 'ID_QUEUE';
    case ScoutApproval = 'SCOUT_APPROVAL';
    case AthleteClaim = 'ATHLETE_CLAIM';
    case CoachAppointed = 'COACH_APPOINTED';
    case CoachNote = 'COACH_NOTE';
    case CoachRequest = 'COACH_REQUEST';
    case CoachRequestDeclined = 'COACH_REQUEST_DECLINED';
    case MilestoneMention = 'MILESTONE_MENTION';
    case RecruitmentFollowUp = 'RECRUITMENT_FOLLOW_UP';
    case PlayerEvaluated = 'PLAYER_EVALUATED';
    case SpotlightApproval = 'SPOTLIGHT_APPROVAL';
    case SpotlightPublished = 'SPOTLIGHT_PUBLISHED';
    case DevelopmentPlan = 'DEVELOPMENT_PLAN';
    case HighlightApproval = 'HIGHLIGHT_APPROVAL';
    case SavedSearchMatches = 'SAVED_SEARCH_MATCHES';

    public function category(): NotificationCategory
    {
        return match ($this) {
            self::ContactRequest, self::RequestApproved, self::RequestDenied, self::TrialInvite, self::TrialResponse,
            self::RosterInvite, self::RosterRequest, self::RosterConfirm, self::RosterDeclined,
            self::AthleteClaim, self::CoachRequest, self::CoachRequestDeclined, self::RecruitmentFollowUp, self::SpotlightApproval, self::HighlightApproval, self::SavedSearchMatches => NotificationCategory::Requests,
            self::RegistrationConfirmed, self::RegistrationNew, self::EventFull => NotificationCategory::Events,
            self::NewMessage, self::CoachNote, self::PlayerEvaluated, self::SpotlightPublished, self::DevelopmentPlan, self::MilestoneMention => NotificationCategory::Messages,
            self::VerificationApproved, self::VerificationRejected, self::ScoutApproved, self::ScoutRejected,
            self::IdQueue, self::ScoutApproval, self::CoachAppointed => NotificationCategory::Account,
        };
    }
}
