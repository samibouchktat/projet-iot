import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';

import type { Source } from '../dashboards/dashboard-types';
import {
  ACTION_LABELS, complete, operatorOptions,
  type Action, type Condition, type RuleDraft, type Value,
} from './automation-api';
import { TypedValueField } from './typed-value-field';

export function emptyDraft(): RuleDraft {
  return {
    name:'', description:'', device_id:'', trigger_definition_id:'', mode:'AND', cooldown_seconds:60,
    conditions:[{definition_id:'',operator:'EQ',value:null}], actions:[newAction('IN_APP')],
  };
}

function newAction(kind: Action['kind']): Action {
  return kind === 'COMMAND'
    ? {kind,device_id:'',definition_id:'',parameters:{}}
    : {kind,severity:'INFO',title:'',message:''};
}

@Component({
  selector:'wc-rule-form',
  imports:[FormsModule,ButtonModule,RouterLink,TypedValueField],
  templateUrl:'./rule-form.html',
  styleUrl:'./rule-form.css',
  changeDetection:ChangeDetectionStrategy.OnPush,
})
export class RuleForm {
  readonly draft = input.required<RuleDraft>();
  readonly sources = input.required<Source[]>();
  readonly results = input.required<Source[]>();
  readonly sourceLoading = input(false);
  readonly sourceError = input('');
  readonly saving = input(false);
  readonly saved = output<RuleDraft>();
  readonly cancelled = output<void>();
  readonly changed = output<RuleDraft>();
  readonly search = output<string>();
  protected readonly filter = signal('');
  protected readonly error = signal('');
  protected readonly source = computed(() => this.sources().find(row => row.id === this.draft().device_id));
  protected readonly measures = computed(() => this.source()?.telemetry ?? []);
  protected readonly matches = computed(() => this.results().filter(device => device.telemetry.length > 0));
  protected readonly sourceOptions = computed(() => {
    const selected = this.source();
    const matches = this.matches();
    return selected && !matches.some(device => device.id === selected.id) ? [selected, ...matches] : matches;
  });
  protected readonly hasTrigger = computed(() =>
    this.measures().some(field => field.id === this.draft().trigger_definition_id));
  protected readonly operatorOptions = operatorOptions;
  protected readonly actionLabels = ACTION_LABELS;

  protected update(fields: Partial<RuleDraft>): void {
    this.error.set('');
    this.changed.emit({...this.draft(),...fields});
  }

  protected searchFor(value: string): void {
    this.filter.set(value);
    this.search.emit(value);
  }

  protected applySource(deviceId: string): void {
    const rule = this.draft();
    if (rule.device_id === deviceId) return;
    const measures = this.sourceOptions().find(item => item.id === deviceId)?.telemetry ?? [];
    const validMeasure = (id: string) => measures.some(field => field.id === id);
    const trigger = validMeasure(rule.trigger_definition_id)
      ? rule.trigger_definition_id : measures.length === 1 ? measures[0].id : '';
    this.update({
      device_id: deviceId, trigger_definition_id: trigger,
      conditions: rule.conditions.map((item, index) => validMeasure(item.definition_id) ? item : ({
        definition_id: index === 0 ? trigger : '', operator: 'EQ', value: null,
      })),
    });
  }

  protected selectTrigger(trigger: string): void {
    const draft = this.draft();
    const conditions = draft.conditions.map((row, index) => {
      const followsTrigger = row.definition_id === draft.trigger_definition_id && row.operator === 'EQ' && row.value === null;
      return index === 0 && (!row.definition_id || followsTrigger) ? {...row, definition_id: trigger} : row;
    });
    this.update({trigger_definition_id: trigger, conditions});
  }

  protected selectCondition(index: number, definitionId: string): void {
    if (this.draft().conditions[index].definition_id === definitionId) return;
    this.condition(index, {definition_id: definitionId, operator: 'EQ', value: null});
  }

  protected condition(index: number, fields: Partial<Condition>) {
    this.update({conditions:this.draft().conditions.map((row,position) => position === index ? {...row,...fields} : row)});
  }

  protected appendCondition() {
    this.update({conditions:[...this.draft().conditions,{definition_id:'',operator:'EQ',value:null}]});
  }

  protected removeCondition(index: number) {
    this.update({conditions:this.draft().conditions.filter((_,position) => position !== index)});
  }

  protected action(index: number, item: Action) {
    this.update({actions:this.draft().actions.map((action, position) => position === index ? item : action)});
  }

  protected actionKind(index: number, kind: Action['kind']) {
    this.action(index,newAction(kind));
  }

  protected appendAction() {
    this.update({actions:[...this.draft().actions,newAction('IN_APP')]});
  }

  protected removeAction(index: number) {
    this.update({actions:this.draft().actions.filter((_,position) => position !== index)});
  }

  protected commands(device: string) {
    return this.sources().find(row => row.id === device)?.commands ?? [];
  }

  protected setParameter(index:number, key:string, value:Value|null) {
    const action = this.draft().actions[index];
    if (action.kind !== 'COMMAND') return;
    const parameters = {...action.parameters};
    if (value === null) delete parameters[key];
    else parameters[key] = value;
    this.action(index,{...action,parameters});
  }

  protected submit(): void {
    const rule = this.draft();
    if (!rule.name.trim()) {
      this.error.set('Saisissez le nom de la règle.');
      return;
    }
    if (!this.hasTrigger()) {
      this.error.set('Choisissez un équipement source et sa mesure déclenchante.');
      return;
    }
    if (rule.conditions.some(item =>
      !this.measures().some(field => field.id === item.definition_id) || !complete(item.value)
    )) {
      this.error.set('Pour chaque condition, choisissez une mesure et renseignez sa valeur de comparaison.');
      return;
    }
    if (!Number.isInteger(rule.cooldown_seconds) || rule.cooldown_seconds < 0 || rule.cooldown_seconds > 86400 ||
        rule.actions.some(item => item.kind === 'COMMAND'
          ? !item.device_id || !item.definition_id || Object.values(item.parameters).some(value => !complete(value))
          : !item.title.trim() || !item.message.trim())) {
      this.error.set('Complétez les actions et la temporisation.');
      return;
    }
    this.saved.emit(rule);
  }
}
