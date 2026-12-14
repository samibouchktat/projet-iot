import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';

import type { TelemetryDefinition } from '../profiles/profile-types';

import { type Dashboard, type DashboardInventory, type DashboardSummary, type Source,
         type Point, type Value, type WidgetData } from './dashboard-types';

const ROOT = '/api/v1/dashboards';

@Injectable({providedIn: 'root'})
export class DashboardApi {
  private readonly http = inject(HttpClient);

  list(offset: number) {
    return this.http.get<DashboardSummary[]>(ROOT, {params: {offset, limit: 21}});
  }

  inventory() { return this.http.get<DashboardInventory>('/api/v1/admin/dashboards'); }

  create(name: string) { return this.http.post<Dashboard>(ROOT, {name}); }
  get(id: string) { return this.http.get<Dashboard>(`${ROOT}/${id}`); }

  save({id, name, description, revision, widgets}: Dashboard) {
    return this.http.put<Dashboard>(`${ROOT}/${id}`, {name, description, revision, widgets});
  }

  remove(id: string) { return this.http.delete<void>(`${ROOT}/${id}`); }

  sources(query: string) {
    const params = new HttpParams().set('q', query).set('limit', 100);
    return this.http.get<Source[]>(`${ROOT}/sources`, {params});
  }

  previewMeasure(deviceId: string, measure: TelemetryDefinition & {id: string}, limit: number) {
    return this.http.get<{items: (Point & {telemetry_definition_id: string})[]}>(
      '/api/v1/devices/' + deviceId + '/telemetry', {params: {key: measure.key, limit}},
    ).pipe(map(result => result.items.filter(item => item.telemetry_definition_id === measure.id)));
  }

  data(id: string) { return this.http.get<WidgetData[]>(`${ROOT}/${id}/data`); }

  action(board: string, widget: string, request_id: string, revision: number, value: Value | null) {
    return this.http.post<{status: string}>(`${ROOT}/${board}/widgets/${widget}/command`, {request_id, revision, value});
  }

  ticket(dashboard_id: string) {
    return this.http.post<{ticket: string}>('/api/v1/ws-ticket', {dashboard_id});
  }
}
