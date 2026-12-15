<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EventGameBoard extends Model
{
    /**
     * Sports with a live game board, and the length of one period (quarter or half) in seconds.
     *
     * @var array<string, int>
     */
    public const PERIOD_SECONDS = ['BASKETBALL' => 600, 'SOCCER' => 2700];

    /** Creates the empty board when a supported match starts; other events have none. */
    public static function openFor(Event $event): ?self
    {
        if ($event->type !== 'MATCH' || ! isset(self::PERIOD_SECONDS[$event->sport])) {
            return null;
        }

        return self::query()->firstOrCreate(
            ['event_id' => $event->id],
            ['seconds_remaining' => self::PERIOD_SECONDS[$event->sport], 'player_stats' => [], 'action_log' => []],
        );
    }

    protected $fillable = [
        'event_id', 'period', 'seconds_remaining', 'status', 'clock_started_at',
        'home_score', 'away_score', 'player_stats', 'action_log',
    ];

    protected function casts(): array
    {
        return [
            'clock_started_at' => 'datetime',
            'player_stats' => 'array',
            'action_log' => 'array',
        ];
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }
}
