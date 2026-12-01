import { Injectable, computed, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class GlobalLoadingService {
  private readonly activeRequests = signal(0);

  readonly isLoading = computed(() => this.activeRequests() > 0);

  beginRequest(): void {
    this.activeRequests.update((count) => count + 1);
  }

  endRequest(): void {
    this.activeRequests.update((count) => count - 1);
  }
}
