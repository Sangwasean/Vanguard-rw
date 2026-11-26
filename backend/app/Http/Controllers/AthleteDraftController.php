<?php

namespace App\Http\Controllers;

use App\Http\Requests\SaveAthleteDraftRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AthleteDraftController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $draft = DB::table('athlete_drafts')->where('user_id', $request->user()->id)->first();

        return response()->json([
            'data' => $draft ? json_decode($draft->profile, true, flags: JSON_THROW_ON_ERROR) : null,
        ])->header('Cache-Control', 'private, no-store');
    }

    public function update(SaveAthleteDraftRequest $request): JsonResponse
    {
        $profile = $request->validated();
        $now = now();

        DB::table('athlete_drafts')->upsert([
            'user_id' => $request->user()->id,
            'profile' => json_encode($profile, JSON_THROW_ON_ERROR),
            'created_at' => $now,
            'updated_at' => $now,
        ], ['user_id'], ['profile', 'updated_at']);

        return response()->json(['data' => $profile])->header('Cache-Control', 'private, no-store');
    }
}
