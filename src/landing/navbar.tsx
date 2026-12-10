import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';

const LINKS = [
  { href: '#features', label: 'Features' },
  { href: '#how', label: 'How it works' },
  { href: '#example', label: 'Example' },
] as const;

/** Floating pill navigation. */
export function Navbar(): React.JSX.Element {
  return (
    <header className="sticky top-4 z-40 px-4">
      <nav
        aria-label="Main"
        className="mx-auto flex max-w-2xl items-center gap-2 rounded-full border bg-card/90 p-2 pl-5 shadow-sm backdrop-blur"
      >
        <a href="/" className="mr-auto text-lg sm:mr-4">
          <Logo />
        </a>
        <ul className="mr-auto hidden items-center gap-6 text-[0.9375rem] font-medium sm:flex">
          {LINKS.map((l) => (
            <li key={l.href}>
              <a href={l.href} className="text-foreground/80 hover:text-foreground">
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        <Button asChild variant="ink" className="h-11 rounded-full px-5 text-[0.9375rem]">
          <a href="/app/">Open dashboard</a>
        </Button>
      </nav>
    </header>
  );
}
