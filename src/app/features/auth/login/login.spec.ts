import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NEVER } from 'rxjs';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../../core/services/auth';
import { Login } from './login';

describe('Login', () => {
  let component: Login;
  let fixture: ComponentFixture<Login>;
  let authService: { login: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    authService = { login: vi.fn() };
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        { provide: AuthService, useValue: authService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('stops loading and shows an error when login does not respond in time', () => {
    vi.useFakeTimers();
    authService.login.mockReturnValue(NEVER);
    component.form.setValue({ email: 'julia@example.com', password: 'longpassword' });

    component.submit();
    expect(component.isLoading).toBe(true);

    vi.advanceTimersByTime(30_000);

    expect(component.isLoading).toBe(false);
    expect(component.errorMessage).toBe(
      'Login is taking longer than expected. Please try again.',
    );
    vi.useRealTimers();
  });
});
