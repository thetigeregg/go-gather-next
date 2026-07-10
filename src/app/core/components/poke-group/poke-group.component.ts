import { Component, Input } from '@angular/core';
import { PanelModule } from 'primeng/panel';
import { GatherPokemonComponent } from '../gather-pokemon/gather-pokemon.component';
import { Generation } from '../../services/filter.service';
import { UserSettings } from '../../services/user-data.service';

@Component({
  selector: 'app-poke-group',
  standalone: true,
  imports: [GatherPokemonComponent, PanelModule],
  templateUrl: './poke-group.component.html',
  styleUrl: './poke-group.component.scss',
})
export class PokeGroupComponent {
  @Input() generation!: Generation;
  @Input() userSettings!: UserSettings;
}
