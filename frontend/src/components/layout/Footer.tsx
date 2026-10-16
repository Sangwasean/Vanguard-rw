import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="container-page flex flex-col gap-3 py-8 text-sm text-mute md:flex-row md:items-center md:justify-between">
        <p>Vanguard helps young athletes in Rwanda get seen, safely.</p>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
          <Link href="/events" className="hover:text-ink">
            Events
          </Link>
          <Link href="/orgs" className="hover:text-ink">
            Academies
          </Link>

          <Link href="/scout" className="hover:text-ink">
            Discover talent
          </Link>
          <Link href="/register" className="hover:text-ink">
            Create an account
          </Link>
          <Link href="/admin/verifications" className="hover:text-ink">
            Admin
          </Link>
          <Link href="/settings" className="hover:text-ink">
            Settings
          </Link>
        </nav>
      </div>
    </footer>
  );
}
