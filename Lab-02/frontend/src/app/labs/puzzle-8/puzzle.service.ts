import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { SolveRequest, SolveResponse } from './puzzle.models';

const API_BASE = 'http://localhost:8000/lab01';

/** Talks to the puzzle-8 backend. */
@Injectable({ providedIn: 'root' })
export class PuzzleService {
  constructor(private http: HttpClient) {}

  solve(req: SolveRequest): Observable<SolveResponse> {
    return this.http.post<SolveResponse>(`${API_BASE}/solve`, req);
  }
}
