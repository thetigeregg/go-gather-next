import { APP_INITIALIZER, ApplicationConfig, inject, provideZoneChangeDetection } from '@angular/core';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { catchError, firstValueFrom, of } from 'rxjs';
import { UserDataService } from './core/services/user-data.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideAnimationsAsync(),
    provideHttpClient(withFetch()),
    {
      provide: APP_INITIALIZER,
      multi: true,
      // Several components (side-menu, preset-query-editor) read
      // UserDataService.getUserSettings() synchronously in their own
      // constructors, and both are unconditionally instantiated at
      // app-shell bootstrap — before AppComponent.ngOnInit()'s own
      // catalog/progress/config forkJoin even starts. Blocking bootstrap on
      // this one extra (equally fast, local) request is the only way to
      // guarantee those constructors see real settings instead of the
      // DEFAULT_SETTINGS placeholder. A failed load is swallowed (logged,
      // not rethrown) so a settings-API outage can't hang the whole app —
      // DEFAULT_SETTINGS stands in as a safe degradation, matching the
      // fire-and-forget-with-console.error philosophy used elsewhere in
      // UserDataService.
      useFactory: () => {
        const userDataService = inject(UserDataService);
        return () =>
          firstValueFrom(
            userDataService.loadSettings().pipe(
              catchError(err => {
                console.error('Failed to load settings', err);
                return of(undefined);
              })
            )
          );
      },
    },
  ],
};
