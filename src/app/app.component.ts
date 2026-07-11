import { Component, OnInit } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { ToolbarModule } from 'primeng/toolbar';
import { ScrollTopModule } from 'primeng/scrolltop';
import { forkJoin, tap } from 'rxjs';
import { PokeGroupComponent } from './core/components/poke-group/poke-group.component';
import { SideMenuComponent } from './core/components/side-menu/side-menu.component';
import { PokeDataService } from './core/services/poke-data.service';
import { FilterService, Generation } from './core/services/filter.service';
import { UserDataService, UserSettings } from './core/services/user-data.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [PokeGroupComponent, ToolbarModule, ButtonModule, ScrollTopModule, SideMenuComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent implements OnInit {
  title = 'go-gather';

  generationToPokemonMap: Generation[] = [];
  userSettings!: UserSettings;

  constructor(
    private pokeDataService: PokeDataService,
    private userDataService: UserDataService,
    private filterService: FilterService
  ) {}

  ngOnInit(): void {
    this.userSettings = this.userDataService.getUserSettings();

    forkJoin([this.pokeDataService.loadCatalog(), this.userDataService.loadProgress()]).subscribe(
      () => {
        this.generationToPokemonMap = this.filterService.groupPokemonByGeneration(
          this.userDataService.getUserSettings()
        );
      }
    );

    this.userDataService
      .listenForUserSettingsChanges()
      .pipe(tap(newUserSettings => (this.userSettings = newUserSettings)))
      .subscribe(userSettings => {
        this.generationToPokemonMap = this.filterService.groupPokemonByGeneration(userSettings);
      });

    // Only "Uncaught Only" makes catch/uncatch actions change what's
    // visible, so re-filtering on every progress change elsewhere would be
    // wasted work — skip it unless that setting is actually in effect.
    this.userDataService.listenForProgressChanges().subscribe(() => {
      if (this.userSettings.showUncaughtOnly) {
        this.generationToPokemonMap = this.filterService.groupPokemonByGeneration(this.userSettings);
      }
    });
  }
}
