import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { API_BASE_URL } from '../../constants/api.constants';
import { AuthService } from '../../core/services/auth';
import { EditArticle } from './edit-article';
import { vi } from 'vitest';

describe('EditArticle', () => {
  let component: EditArticle;
  let fixture: ComponentFixture<EditArticle>;
  let httpTestingController: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [EditArticle],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: '3' }) } },
        },
      ],
    }).compileComponents();

    TestBed.inject(AuthService).saveToken(createToken(5));
    fixture = TestBed.createComponent(EditArticle);
    component = fixture.componentInstance;
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify();
    sessionStorage.clear();
  });

  it('loads the article and submits trimmed updates to the PUT endpoint', async () => {
    const navigateSpy = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture.detectChanges();

    httpTestingController
      .expectOne(
        (request) =>
          request.url === `${API_BASE_URL}/Articles/articleDetail` &&
          request.params.get('id') === '3',
      )
      .flush(createArticle());
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.articleForm.getRawValue()).toEqual({
      title: 'Original title',
      content: 'Original content',
    });

    component.articleForm.setValue({
      title: '  Updated title  ',
      content: '  Updated content  ',
    });
    component.submitUpdate();

    const updateRequest = httpTestingController.expectOne(`${API_BASE_URL}/Articles/3`);
    expect(updateRequest.request.method).toBe('PUT');
    expect(updateRequest.request.body).toEqual({
      title: 'Updated title',
      content: 'Updated content',
    });
    updateRequest.flush({
      message: 'Article updated successfully.',
      id: 3,
      title: 'Updated title',
      content: 'Updated content',
      updatedAt: '2026-11-26T12:00:00',
    });
    await fixture.whenStable();

    expect(navigateSpy).toHaveBeenCalledWith('/my-articles');
  });

  it('does not show an edit form for an article owned by another user', async () => {
    fixture.detectChanges();
    httpTestingController
      .expectOne(
        (request) =>
          request.url === `${API_BASE_URL}/Articles/articleDetail` &&
          request.params.get('id') === '3',
      )
      .flush(createArticle(7));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('You can only edit your own articles.');

    component.submitUpdate();
    httpTestingController.expectNone(`${API_BASE_URL}/Articles/3`);
  });

  it('does not submit blank or whitespace-only fields', async () => {
    fixture.detectChanges();
    httpTestingController
      .expectOne(
        (request) =>
          request.url === `${API_BASE_URL}/Articles/articleDetail` &&
          request.params.get('id') === '3',
      )
      .flush(createArticle());
    await fixture.whenStable();

    component.articleForm.setValue({ title: '  ', content: '  ' });
    component.submitUpdate();

    expect(component.saveError()).toBe('Title and content cannot be empty.');
    httpTestingController.expectNone(`${API_BASE_URL}/Articles/3`);
  });
});

function createArticle(authorId = 5) {
  return {
    id: 3,
    title: 'Original title',
    content: 'Original content',
    createdAt: '2026-11-17T12:55:40.252454',
    updatedAt: null,
    likesCount: 0,
    commentsCount: 0,
    author: {
      id: authorId,
      username: 'writer',
      profileImageUrl: null,
    },
  };
}

function createToken(userId: number): string {
  const encode = (value: string) =>
    btoa(value).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const payload = JSON.stringify({
    sub: String(userId),
    exp: Math.floor(Date.now() / 1000) + 3600,
  });
  return `${encode('{"alg":"HS256","typ":"JWT"}')}.${encode(payload)}.${encode('signature')}`;
}
