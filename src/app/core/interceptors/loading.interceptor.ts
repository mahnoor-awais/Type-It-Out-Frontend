import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize } from 'rxjs';
import { GlobalLoadingService } from '../services/global-loading';

export const loadingInterceptor: HttpInterceptorFn = (request, next) => {
  const loadingService = inject(GlobalLoadingService);
  loadingService.beginRequest();

  return next(request).pipe(finalize(() => loadingService.endRequest()));
};
