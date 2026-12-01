import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { loadingInterceptor } from '../interceptors/loading.interceptor';
import { LoadingOverlay } from '../../shared/loading-overlay/loading-overlay';
import { GlobalLoadingService } from './global-loading';

describe('GlobalLoadingService with loadingInterceptor', () => {
  let http: HttpClient;
  let httpTestingController: HttpTestingController;
  let loadingService: GlobalLoadingService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([loadingInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpTestingController = TestBed.inject(HttpTestingController);
    loadingService = TestBed.inject(GlobalLoadingService);
  });

  afterEach(() => {
    httpTestingController.verify();
  });

  it('keeps the overlay active until all concurrent requests complete', () => {
    http.get('/api/first').subscribe();
    http.get('/api/second').subscribe();

    expect(loadingService.isLoading()).toBe(true);

    httpTestingController.expectOne('/api/first').flush({});
    expect(loadingService.isLoading()).toBe(true);

    httpTestingController.expectOne('/api/second').flush({});
    expect(loadingService.isLoading()).toBe(false);
  });

  it('clears loading state after a failed request', () => {
    http.get('/api/failure').subscribe({ error: () => undefined });

    httpTestingController
      .expectOne('/api/failure')
      .flush('Request failed', { status: 500, statusText: 'Server Error' });

    expect(loadingService.isLoading()).toBe(false);
  });

  it('renders the shared overlay while a request is pending', () => {
    const fixture = TestBed.createComponent(LoadingOverlay);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.loading-overlay')).toBeNull();

    http.get('/api/overlay').subscribe();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.loading-overlay')).not.toBeNull();

    httpTestingController.expectOne('/api/overlay').flush({});
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.loading-overlay')).toBeNull();
  });
});
