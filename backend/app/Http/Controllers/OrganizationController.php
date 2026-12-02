<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use App\Http\Requests\SaveOrganizationRequest;
use App\Http\Resources\OrganizationResource;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;

class OrganizationController extends Controller
{
    /**
     * Public directory of organizations, verified first.
     */
    public function index(): AnonymousResourceCollection
    {
        $organizations = Organization::query()
            ->withCount(['confirmedRosterEntries', 'followers'])
            ->orderByRaw('verified_at is null')
            ->orderBy('name')
            ->limit(200)
            ->get();

        return OrganizationResource::collection($organizations);
    }

    /**
     * Public organization page with its confirmed roster and announcements.
     */
    public function show(Organization $organization): OrganizationResource
    {
        return new OrganizationResource($this->loadPublicDetail($organization));
    }

    /**
     * A platform administrator creates an organization and appoints its first administrator.
     */
    public function store(SaveOrganizationRequest $request): JsonResponse
    {
        Gate::authorize('create', Organization::class);

        $admin = $request->user()->hasRole(Role::SuperAdmin)
            ? User::whereEmail($request->validated('adminEmail'))->firstOrFail()
            : $request->user();

        $organization = DB::transaction(function () use ($request, $admin): Organization {
            $organization = new Organization($request->organizationAttributes());
            $organization->slug = $this->uniqueSlug($organization->name);
            $organization->save();

            $organization->admins()->attach($admin);

            if (! $admin->hasRole(Role::SuperAdmin)) {
                $admin->account_type = Role::OrgAdmin;
                $admin->save();
            }

            return $organization;
        });

        return (new OrganizationResource($this->loadPublicDetail($organization)))
            ->response()
            ->setStatusCode(201);
    }

    public function update(SaveOrganizationRequest $request, Organization $organization): OrganizationResource
    {
        Gate::authorize('manage', $organization);

        $organization->update($request->organizationAttributes());

        return new OrganizationResource($this->loadPublicDetail($organization));
    }

    /**
     * The organizations the signed-in administrator manages.
     */
    public function mine(Request $request): AnonymousResourceCollection
    {
        $organizations = Organization::query()
            ->whereHas('admins', fn (Builder $query) => $query->whereKey($request->user()->id))
            ->withCount(['confirmedRosterEntries', 'followers'])
            ->with('announcements')
            ->orderBy('name')
            ->get();

        return OrganizationResource::collection($organizations);
    }

    private function loadPublicDetail(Organization $organization): Organization
    {
        return $organization
            ->load(['announcements', 'confirmedRosterEntries.athleteProfile.sports', 'coaches' => fn ($query) => $query->orderBy('first_name')])
            ->loadCount(['confirmedRosterEntries', 'followers']);
    }

    private function uniqueSlug(string $name): string
    {
        $base = Str::limit(Str::slug($name), 100, '') ?: 'organization';
        $slug = $base;

        while (Organization::where('slug', $slug)->exists()) {
            $slug = $base.'-'.Str::lower(Str::random(4));
        }

        return $slug;
    }
}
