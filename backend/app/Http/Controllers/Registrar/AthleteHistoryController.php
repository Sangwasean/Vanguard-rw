<?php

namespace App\Http\Controllers\Registrar;

use App\Http\Controllers\Controller;
use App\Http\Resources\Registrar\AthleteRecordChangeResource;
use App\Models\AthleteProfile;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

/**
 * Who created or changed an athlete's record, newest first.
 */
class AthleteHistoryController extends Controller
{
    public function __invoke(AthleteProfile $athlete): AnonymousResourceCollection
    {
        Gate::authorize('viewHistory', $athlete);

        return AthleteRecordChangeResource::collection(
            $athlete->recordChanges()->with('user')->latest('created_at')->latest('id')->limit(100)->get(),
        );
    }
}
