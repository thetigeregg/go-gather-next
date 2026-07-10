import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CardModule } from 'primeng/card';
import { DividerModule } from 'primeng/divider';
import { GatherEntryComponent } from '../gather-entry/gather-entry.component';
import { SpeciesGroup } from '../../services/filter.service';
import { UserSettings } from '../../services/user-data.service';

@Component({
  selector: 'app-gather-pokemon',
  standalone: true,
  imports: [CardModule, DividerModule, GatherEntryComponent, CommonModule],
  templateUrl: './gather-pokemon.component.html',
  styleUrl: './gather-pokemon.component.scss',
})
export class GatherPokemonComponent {
  @Input() speciesGroup!: SpeciesGroup;
  @Input() userSettings!: UserSettings;
}
