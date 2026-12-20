<?php

// Prune expired sanctum tokens daily
Schedule::command('sanctum:prune-expired --hours=24')->daily();

// Remind scouts about recruitment follow-ups that have come due
Schedule::command('recruitment:send-follow-ups')->dailyAt('07:00')->withoutOverlapping();

// Tell scouts about newly published athletes who match their saved searches
Schedule::command('saved-searches:send-alerts')->dailyAt('07:30')->withoutOverlapping();
