import { HttpClient } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { Subject, catchError, finalize, forkJoin, map, of, switchMap, timer } from 'rxjs';

import { errorMessage } from '../../core/identity';
import { DashboardApi } from '../dashboards/dashboard-api';
import type { Source } from '../dashboards/dashboard-types';
import { DeviceApi } from '../devices/device-api';
import { PROFILES, type Profile } from '../profiles/profile-types';
import {
  ACTION_LABELS, AutomationApi, RESULT_LABELS, complete, valueText,
  type Execution, type Rule, type RuleDraft, type RuleSummary, type Simulation, type Value,
} from './automation-api';
import { emptyDraft, RuleForm } from './rule-form';
import { TypedValueField } from './typed-value-field';

@Component({
  imports:[ButtonModule, DatePipe, TagModule, RuleForm, TypedValueField],
  templateUrl:'./rules-page.html',
  changeDetection:ChangeDetectionStrategy.OnPush,
})
export class RulesPage {
  private readonly api = inject(AutomationApi);
  private readonly catalog = inject(DashboardApi);
  private readonly destroy = inject(DestroyRef);
  private readonly devices = inject(DeviceApi);
  private readonly http = inject(HttpClient);
  private readonly sourceQueries = new Subject<string>();
  protected readonly admin = inject(ActivatedRoute).snapshot.data['admin'] === true;
  protected readonly stats = signal<{rules:number; enabled:number}|null>(null);
  protected readonly rows = signal<RuleSummary[]>([]);
  protected readonly sources = signal<Source[]>([]);
  protected readonly sourceResults = signal<Source[]>([]);
  protected readonly sourceError = signal('');
  protected readonly selected = signal<Rule|null>(null);
  protected readonly draft = signal<RuleDraft|null>(null);
  protected readonly history = signal<Execution[]>([]);
  protected readonly simulation = signal<Simulation|null>(null);
  protected readonly sample = signal<Partial<Record<string,Value>>>({});
  protected readonly removing = signal(false);
  protected readonly confirming = signal(false);
  protected readonly busy = signal(false);
  protected readonly loading = signal(false);
  protected readonly sourceLoading = signal(false);
  protected readonly offset = signal(0);
  protected readonly historyOffset = signal(0);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly actionLabels = ACTION_LABELS;
  protected readonly status = RESULT_LABELS;
  protected readonly valueText = valueText;
  protected readonly simulationFields = computed(() => {
    const rule = this.selected();
    if (!rule) return [];
    const relevant = new Set([rule.trigger_definition_id,...rule.conditions.map(row=>row.definition_id)]);
    return this.sources().find(row=>row.id===rule.device_id)?.telemetry.filter(row=>relevant.has(row.id)) ?? [];
  });

  constructor() {
    if (this.admin) {
      this.api.inventory().pipe(takeUntilDestroyed(this.destroy)).subscribe({
        next: stats=>this.stats.set(stats),
        error: error=>this.showError(error,'Statistiques indisponibles.'),
      });
    } else {
      this.watchSourceSearch();
      this.load(0);
    }
  }

  protected load(offset:number) {
    if (offset<0) return;
    this.loading.set(true);
    this.api.list(offset).pipe(takeUntilDestroyed(this.destroy),finalize(()=>this.loading.set(false))).subscribe({
      next: rows=> {this.rows.set(rows); this.offset.set(offset);},
      error: error=>this.showError(error,'Impossible de charger les règles.'),
    });
  }

  protected search(query: string): void {
    this.sourceQueries.next(query.trim());
  }

  private watchSourceSearch(): void {
    this.sourceQueries.pipe(
      switchMap(query => {
        this.sourceLoading.set(true);
        this.sourceError.set('');
        this.sourceResults.set([]);
        return timer(query ? 220 : 0).pipe(
          switchMap(() => this.catalog.sources(query)),
          catchError(error => {
            this.sourceError.set(errorMessage(error, 'Impossible de charger les équipements.'));
            return of([]);
          }),
          finalize(() => this.sourceLoading.set(false)),
        );
      }),
      takeUntilDestroyed(this.destroy),
    ).subscribe(rows => {
      this.keepSources(rows);
      this.sourceResults.set(rows);
    });
  }

  private keepSources(rows: Source[]): void {
    this.sources.update(previous => {
      const sources = new Map(previous.map(item => [item.id, item]));
      for (const item of rows) sources.set(item.id, item);
      return [...sources.values()];
    });
  }

  private restoreRuleDevices(rule: Rule): void {
    const ids = new Set([rule.device_id, ...rule.actions.flatMap(action =>
      action.kind === 'COMMAND' ? [action.device_id] : [])]);
    const requests = [...ids].map(id => this.devices.get(id).pipe(
      switchMap(device => this.http.get<Profile & Pick<Source, 'telemetry' | 'commands'>>(
        PROFILES + '/' + device.profile_id,
      ).pipe(
        map(({telemetry, commands}) => ({id, name: device.name, telemetry, commands})),
      )),
      catchError(() => of(null)),
    ));
    forkJoin(requests).pipe(takeUntilDestroyed(this.destroy)).subscribe(rows => {
      if (this.selected()?.id === rule.id) this.keepSources(rows.filter(item => item !== null));
    });
  }

  protected open(id:string) {
    if (this.busy()) return;
    this.reset();
    this.busy.set(true);
    this.api.detail(id).pipe(takeUntilDestroyed(this.destroy),finalize(()=>this.busy.set(false))).subscribe({
      next: rule=> {
        this.selected.set(rule);
        this.restoreRuleDevices(rule);
        this.refreshHistory(0);
      },
      error: error=>this.showError(error,'Impossible d’ouvrir cette règle.'),
    });
  }

  protected newRule() {
    this.reset();
    this.selected.set(null);
    this.draft.set(emptyDraft());
    this.search('');
  }

  protected edit(rule:Rule) {
    this.reset();
    const {id,enabled,revision,...draft}=rule;
    this.draft.set(draft);
    this.search('');
  }

  protected save(draft:RuleDraft) {
    if (this.busy()) return;
    this.error.set('');
    this.busy.set(true);
    this.api.save(draft,this.selected() ?? undefined).pipe(takeUntilDestroyed(this.destroy),
      finalize(()=>this.busy.set(false))).subscribe({
      next: rule=> {
        this.draft.set(null);
        this.selected.set(rule);
        this.notice.set('Règle enregistrée.');
        this.load(0);
        this.refreshHistory(0);
      },
      error: error=>this.showError(error,'Impossible d’enregistrer la règle.'),
    });
  }

  protected toggle(rule:Rule) {
    if (this.busy()) return;
    this.error.set('');
    this.busy.set(true);
    this.api.activate(rule,!rule.enabled).pipe(takeUntilDestroyed(this.destroy),
      finalize(()=>this.busy.set(false))).subscribe({
      next: updated=> {
        this.selected.set(updated);
        this.confirming.set(false);
        this.simulation.set(null);
        this.notice.set(updated.enabled?'Règle activée.':'Règle mise en pause.');
        this.load(this.offset());
      },
      error: error=>this.showError(error,'Impossible de modifier l’activation.'),
    });
  }

  protected remove(rule:Rule) {
    if (this.busy()) return;
    this.error.set('');
    this.busy.set(true);
    this.api.remove(rule).pipe(takeUntilDestroyed(this.destroy),
      finalize(()=>this.busy.set(false))).subscribe({
      next: ()=> {
        this.close();
        this.notice.set('Règle archivée.');
        this.load(0);
      },
      error: error=>this.showError(error,'Impossible d’archiver la règle.'),
    });
  }

  protected close() {
    this.reset();
    this.selected.set(null);
  }

  protected refreshHistory(offset = this.historyOffset()) {
    const id = this.selected()?.id;
    if (!id || offset<0) return;
    this.api.history(id,offset).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: rows=> {
        if (id!==this.selected()?.id) return;
        this.history.set(rows);
        this.historyOffset.set(offset);
      },
      error: error=>this.showError(error,'Historique indisponible.'),
    });
  }

  protected setSample(key:string,value:Value|null) {
    const values={...this.sample()};
    if(value===null) delete values[key];
    else values[key]=value;
    this.sample.set(values);
    this.simulation.set(null);
  }

  protected simulate(rule:Rule) {
    if (this.busy()) return;
    this.error.set('');
    this.busy.set(true);
    const values = Object.fromEntries(Object.entries(this.sample()).filter(([,value])=>complete(value))) as Record<string,Value>;
    this.api.simulate(rule.id,values).pipe(takeUntilDestroyed(this.destroy),
      finalize(()=>this.busy.set(false))).subscribe({
      next: output=>this.simulation.set(output),
      error: error=>this.showError(error,'La simulation a échoué.'),
    });
  }

  private reset() {
    this.draft.set(null);
    this.sample.set({});
    this.simulation.set(null);
    this.removing.set(false);
    this.confirming.set(false);
    this.error.set('');
    this.notice.set('');
  }

  private showError(error:unknown,message:string) {
    this.error.set(errorMessage(error,message));
  }
}
