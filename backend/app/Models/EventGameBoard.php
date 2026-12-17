<?php

namespace App\Models;

use App\Services\GameBoards\GameBoardRules;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * The live score sheet of one match: clock, score per period, every player's statistics and the play-by-play log.
 *
 * @property list<array{home: int, away: int}>|null $period_scores
 * @property array<string, array<string, int>>|null $player_stats
 * @property list<array<string, mixed>>|null $action_log
 * @property Carbon|null $finalized_at
 */
class EventGameBoard extends Model
{
    public const STATUS_PAUSED = 'PAUSED';

    public const STATUS_RUNNING = 'RUNNING';

    public const STATUS_FINAL = 'FINAL';

    protected $fillable = [
        'event_id', 'period', 'seconds_remaining', 'period_seconds', 'status', 'clock_started_at',
        'home_score', 'away_score', 'period_scores', 'player_stats', 'action_log', 'finalized_at',
    ];

    /** Creates the empty board when a match in a supported sport starts; other events have none. */
    public static function openFor(Event $event): ?self
    {
        if ($event->type !== 'MATCH' || ! GameBoardRules::supports($event->sport)) {
            return null;
        }

        return self::query()->firstOrCreate(
            ['event_id' => $event->id],
            [
                'seconds_remaining' => GameBoardRules::for($event->sport)['periodSeconds'] ?? 0,
                'period_scores' => [['home' => 0, 'away' => 0]],
                'player_stats' => [],
                'action_log' => [],
            ],
        );
    }

    protected function casts(): array
    {
        return [
            'clock_started_at' => 'datetime',
            'finalized_at' => 'datetime',
            'rotation' => 'array',
            'period_scores' => 'array',
            'player_stats' => 'array',
            'action_log' => 'array',
        ];
    }

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /** @param  Builder<EventGameBoard>  $query */
    public function scopeFinal(Builder $query): void
    {
        $query->where('status', self::STATUS_FINAL);
    }

    public function isFinal(): bool
    {
        return $this->status === self::STATUS_FINAL;
    }

    /** Seconds left on the clock right now, counting down while it runs. */
    /** Length of each half or quarter in this match: its own setting, else the sport's standard. Null without a clock. */
    public function periodSeconds(string $sport): ?int
    {
        $standard = GameBoardRules::for($sport)['periodSeconds'];

        return $standard === null ? null : (int) ($this->period_seconds ?? $standard);
    }

    /** The period length can change until the first period's clock has run: first period, paused and untouched. */
    public function periodLengthEditable(string $sport): bool
    {
        $length = $this->periodSeconds($sport);

        return $length !== null && ! $this->isFinal() && (int) $this->period === 1
            && $this->status === self::STATUS_PAUSED && (int) $this->seconds_remaining === $length;
    }

    public function remainingSeconds(): int
    {
        if ($this->status !== self::STATUS_RUNNING || ! $this->clock_started_at) {
            return (int) $this->seconds_remaining;
        }

        return max(0, (int) $this->seconds_remaining - (int) $this->clock_started_at->diffInSeconds(now()));
    }

    /**
     * Score per period, with a row for every period played so far.
     *
     * @return list<array{home: int, away: int}>
     */
    public function periodScores(): array
    {
        $scores = array_values($this->period_scores ?? []);
        for ($index = count($scores); $index < max(1, (int) $this->period); $index++) {
            $scores[] = ['home' => 0, 'away' => 0];
        }

        return array_map(fn (array $row): array => ['home' => (int) ($row['home'] ?? 0), 'away' => (int) ($row['away'] ?? 0)], $scores);
    }

    /** Adds (or with a negative value removes) points for one side in one period, then refreshes the match score. */
    public function addPoints(string $sport, string $side, int $points, int $period): void
    {
        $scores = $this->periodScores();
        $index = max(0, $period - 1);
        $scores[$index] ??= ['home' => 0, 'away' => 0];
        $scores[$index][$side] = max(0, $scores[$index][$side] + $points);
        $this->period_scores = $scores;
        $this->recalculateScore($sport);
    }

    /**
     * Timed sports: the sum of every period. Volleyball: sets won, counting only completed sets (every set before the
     * current one, or all of them once the match is final).
     */
    public function recalculateScore(string $sport): void
    {
        $scores = $this->periodScores();

        if (GameBoardRules::for($sport)['scoring'] !== 'SETS') {
            $this->home_score = array_sum(array_column($scores, 'home'));
            $this->away_score = array_sum(array_column($scores, 'away'));

            return;
        }

        $completed = $this->isFinal() ? $scores : array_slice($scores, 0, max(0, (int) $this->period - 1));
        $this->home_score = count(array_filter($completed, fn (array $set): bool => $set['home'] > $set['away']));
        $this->away_score = count(array_filter($completed, fn (array $set): bool => $set['away'] > $set['home']));
    }
}
