<?php

// Prune expired sanctum tokens daily
Schedule::command('sanctum:prune-expired --hours=24')->daily();
