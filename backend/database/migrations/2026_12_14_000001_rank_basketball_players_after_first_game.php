<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $this->updateBasketballGameLines(1);
    }

    public function down(): void
    {
        $this->updateBasketballGameLines(3);
    }

    private function updateBasketballGameLines(int $minimumGames): void
    {
        DB::table('athlete_stat_lines')
            ->where('sport', 'BASKETBALL')
            ->where('source', 'GAME')
            ->orderBy('id')
            ->chunkById(200, function ($lines) use ($minimumGames): void {
                foreach ($lines as $line) {
                    $metrics = is_array($line->metrics) ? $line->metrics : json_decode($line->metrics, true);
                    $metrics = is_array($metrics) ? $metrics : [];
                    $games = (int) ($metrics['games'] ?? 0);
                    $qualified = $games >= $minimumGames;
                    $rating = $qualified && $games > 0
                        ? round(((int) ($metrics['points'] ?? 0)
                            + 1.2 * (int) ($metrics['rebounds'] ?? 0)
                            + 1.5 * (int) ($metrics['assists'] ?? 0)) / $games, 3)
                        : null;

                    DB::table('athlete_stat_lines')->where('id', $line->id)->update([
                        'qualified' => $qualified,
                        'rating' => $rating,
                    ]);
                }
            });
    }
};
