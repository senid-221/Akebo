import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

declare global { interface Window { AKEBO_CONFIG?: { apiBaseUrl?: string }; } }

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly baseUrl = (window.AKEBO_CONFIG?.apiBaseUrl || '/api').replace(/\/$/, '');
  private readonly requestOptions = { withCredentials: true };

  constructor(private readonly http: HttpClient) {}

  get<T>(path: string): Observable<T> {
    return this.http.get<T>(this.url(path), this.requestOptions);
  }

  post<T>(path: string, body: unknown): Observable<T> {
    return this.http.post<T>(this.url(path), body, this.requestOptions);
  }

  patch<T>(path: string, body: unknown): Observable<T> {
    return this.http.patch<T>(this.url(path), body, this.requestOptions);
  }

  private url(path: string): string {
    return this.baseUrl + '/' + path.replace(/^\//, '');
  }
}
