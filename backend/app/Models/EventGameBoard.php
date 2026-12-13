<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EventGameBoard extends Model
{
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
