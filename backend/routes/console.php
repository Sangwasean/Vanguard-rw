<?php

// Prune expired sanctum tokens daily
Schedule::command('sanctum:prune-expired --hours=24')->daily();

// Remind scouts about recruitment follow-ups that have come due
Schedule::command('recruitment:send-follow-ups')->dailyAt('07:00')->withoutOverlapping();
