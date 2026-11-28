<?php

namespace App\Http\Middleware;

use App\Enums\Role;
use App\Exceptions\RoleNotPermittedException;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Restricts a route to users holding one of the listed roles, e.g. `role:SCOUT,SUPER_ADMIN`.
 */
class EnsureUserHasRole
{
    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $allowedRoles = array_map(fn (string $role): Role => Role::from($role), $roles);

        if (! $request->user()?->hasRole(...$allowedRoles)) {
            throw new RoleNotPermittedException;
        }

        return $next($request);
    }
}
