import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, finalize } from 'rxjs';

import { Identity, errorMessage } from '../core/identity';

const clientGroups = [
  { label: 'Pilotage', links: [
    { path: '/espace', icon: 'home', label: 'Mon espace' },
    { path: '/equipements', icon: 'microchip', label: 'Mes équipements' },
    { path: '/tableaux', icon: 'th-large', label: 'Tableaux de bord' },
    { path: '/regles', icon: 'bolt', label: 'Automatisations' },
    { path: '/notifications', icon: 'bell', label: 'Notifications' },
  ] },
  { label: 'Configuration', links: [
    { path: '/profils', icon: 'box', label: 'Profils d’équipements' },
    { path: '/protocoles', icon: 'sitemap', label: 'Protocoles' },
  ] },
];

const adminGroups = [
  { label: 'Administration', links: [
    { path: '/espace', icon: 'home', label: 'Mon espace' },
    { path: '/clients', icon: 'users', label: 'Comptes clients' },
    { path: '/administration/equipements', icon: 'microchip', label: 'Inventaire des équipements' },
    { path: '/profils', icon: 'box', label: 'Profils d’équipements' },
    { path: '/administration/protocoles', icon: 'sitemap', label: 'Protocoles' },
  ] },
  { label: 'Supervision', links: [
    { path: '/administration/supervision', icon: 'chart-line', label: 'Supervision technique' },
    { path: '/administration/tableaux', icon: 'th-large', label: 'Supervision des tableaux' },
    { path: '/administration/regles', icon: 'bolt', label: 'Supervision des règles' },
    { path: '/administration/audit', icon: 'list-check', label: 'Audit et livraisons' },
  ] },
];

@Component({
  selector: 'wc-shell',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell.html',
  styleUrl: './shell.css',
})
export class Shell {
  private readonly router = inject(Router);
  protected readonly identity = inject(Identity);
  protected readonly clientGroups = clientGroups;
  protected readonly adminGroups = adminGroups;
  protected readonly menuOpen = signal(false);
  protected readonly title = signal(this.currentTitle());
  protected readonly logoutError = signal('');
  protected readonly loggingOut = signal(false);

  constructor() {
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd),
      takeUntilDestroyed(),
    ).subscribe(() => {
      this.title.set(this.currentTitle());
      this.menuOpen.set(false);
    });
  }

  protected closeMenu(focus: HTMLElement): void {
    if (!this.menuOpen()) return;
    this.menuOpen.set(false);
    focus.focus({ preventScroll: true });
  }

  private currentTitle(): string {
    let page = this.router.routerState.snapshot.root;
    while (page.firstChild) page = page.firstChild;
    return page.title?.replace(/^WEConnect \| /, '') ?? 'Mon espace';
  }

  protected logout(): void {
    if (this.loggingOut()) return;
    this.logoutError.set('');
    this.loggingOut.set(true);
    this.identity.signOut().pipe(finalize(() => this.loggingOut.set(false))).subscribe({
      next: () => void this.router.navigateByUrl('/connexion'),
      error: error => this.logoutError.set(errorMessage(error, 'La déconnexion a échoué. Réessayez.')),
    });
  }
}
