import { Component, inject } from '@angular/core';
import { GlobalLoadingService } from '../../core/services/global-loading';

@Component({
  selector: 'app-loading-overlay',
  styleUrl: './loading-overlay.css',
  templateUrl: './loading-overlay.html',
})
export class LoadingOverlay {
  readonly isLoading = inject(GlobalLoadingService).isLoading;
}
