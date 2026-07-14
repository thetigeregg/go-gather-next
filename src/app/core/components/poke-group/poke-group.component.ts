import { Component, Input, OnChanges, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { PanelModule } from 'primeng/panel';
import { UserSettings } from '@go-gather/shared';
import { GatherPokemonComponent } from '../gather-pokemon/gather-pokemon.component';
import { Generation } from '../../services/filter.service';
import { UserDataService } from '../../services/user-data.service';

@Component({
  selector: 'app-poke-group',
  standalone: true,
  imports: [GatherPokemonComponent, PanelModule],
  templateUrl: './poke-group.component.html',
  styleUrl: './poke-group.component.scss',
})
export class PokeGroupComponent implements OnInit, OnChanges, OnDestroy {
  @Input() generation!: Generation;
  @Input() userSettings!: UserSettings;

  headerText = '';

  private progressChangeSubscription?: Subscription;

  constructor(private userDataService: UserDataService) {}

  ngOnInit(): void {
    this.progressChangeSubscription = this.userDataService
      .listenForProgressChanges()
      .subscribe(() => this.updateHeaderText());
  }

  ngOnChanges(): void {
    this.updateHeaderText();
  }

  ngOnDestroy(): void {
    this.progressChangeSubscription?.unsubscribe();
  }

  private updateHeaderText(): void {
    const entries = this.generation.speciesList.flatMap(group => group.entries);
    const total = entries.length;
    const caught = entries.filter(entry => this.userDataService.getItemState(entry.id)).length;

    this.headerText = `${this.generation.generationName} (${caught}/${total})`;
  }
}
