<?php

use App\Services\Rankings\SportStatistics;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('event_game_boards', function (Blueprint $table): void {
            $table->json('rotation')->nullable();
        });
        Schema::create('shortlist_entries', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('athlete_profile_id')->constrained()->cascadeOnDelete();
            $table->text('note')->nullable();
            $table->unique(['user_id', 'athlete_profile_id']);
        });
        $this->qualify(true);
    }

    public function down(): void
    {
        $this->qualify(false);
        Schema::dropIfExists('shortlist_entries');
        Schema::table('event_game_boards', function (Blueprint $table): void {
            $table->dropColumn('rotation');
        });
    }

    private function qualify(bool $enabled): void
    {
        DB::table('athlete_stat_lines')->where('source', 'GAME')
            ->whereIn('sport', ['SOCCER', 'BASKETBALL', 'HANDBALL', 'VOLLEYBALL', 'NETBALL'])
            ->chunkById(200, function ($rows) use ($enabled): void {
                foreach ($rows as $row) {
                    $metrics = json_decode($row->metrics, true);
                    if (in_array((int) ($metrics['matches'] ?? $metrics['games'] ?? 0), [1, 2], true)) {
                        DB::table('athlete_stat_lines')->where('id', $row->id)->update([
                            'qualified' => $enabled, 'rating' => $enabled ? SportStatistics::rating($row->sport, $metrics) : null,
                        ]);
                    }
                }
            });
    }
};
