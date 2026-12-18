<?php

namespace App\Enums;

/**
 * The ways an athlete can be featured. Each category has a rule for suggesting athletes from verified match data.
 */
enum SpotlightCategory: string
{
    case PlayerOfTheWeek = 'PLAYER_OF_THE_WEEK';
    case PlayerOfTheMonth = 'PLAYER_OF_THE_MONTH';
    case TeamOfTheWeek = 'TEAM_OF_THE_WEEK';
    case InForm = 'IN_FORM';
    case RisingStar = 'RISING_STAR';
    case MostImproved = 'MOST_IMPROVED';
    case TopGoalScorer = 'TOP_GOAL_SCORER';
    case BestGoalkeeper = 'BEST_GOALKEEPER';
    case TopBasketballPerformer = 'TOP_BASKETBALL_PERFORMER';
    case HiddenGem = 'HIDDEN_GEM';

    public function label(): string
    {
        return match ($this) {
            self::PlayerOfTheWeek => 'Player of the week',
            self::PlayerOfTheMonth => 'Player of the month',
            self::TeamOfTheWeek => 'Team of the week',
            self::InForm => 'Players in form',
            self::RisingStar => 'Rising stars',
            self::MostImproved => 'Most improved',
            self::TopGoalScorer => 'Top goal scorers',
            self::BestGoalkeeper => 'Best goalkeepers',
            self::TopBasketballPerformer => 'Top basketball performers',
            self::HiddenGem => 'Hidden gems',
        };
    }

    /** How many days of matches the category looks back over. */
    public function days(): int
    {
        return in_array($this, [self::PlayerOfTheWeek, self::TeamOfTheWeek], true) ? 7 : 30;
    }

    /**
     * The sports the category applies to, or null for every sport with game boards.
     *
     * @return list<string>|null
     */
    public function sports(): ?array
    {
        return match ($this) {
            self::TopGoalScorer => ['SOCCER', 'HANDBALL', 'NETBALL'],
            self::BestGoalkeeper => ['SOCCER', 'HANDBALL'],
            self::TopBasketballPerformer => ['BASKETBALL'],
            default => null,
        };
    }

    public function appliesTo(string $sport): bool
    {
        return $this->sports() === null || in_array($sport, $this->sports(), true);
    }
}
